import io
import logging
import shutil
import subprocess
import tempfile
import wave
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from fastapi import HTTPException, status

from app.core.config import settings

logger = logging.getLogger(__name__)

ALLOWED_MIME_TYPES = {
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/mpeg",
    "audio/mp3",
    "audio/mp4",
    "audio/x-m4a",
    "audio/m4a",
    "audio/aac",
    "audio/webm",
    "audio/ogg",
    "application/octet-stream",  # fallback when browser omits MIME on blob
}

ALLOWED_EXTENSIONS = {".wav", ".m4a", ".mp3", ".mp4", ".webm", ".ogg", ".aac"}


@dataclass
class ProcessedAudio:
    wav_bytes: bytes
    waveform: np.ndarray
    sample_rate: int
    duration_sec: float
    original_duration_sec: float
    rms_energy: float
    snr_db: float
    features: np.ndarray  # shape: (1, 1, 64, 128) Mel-Spectrogram normalized
    mfcc_summary: np.ndarray  # shape: (40,)
    output_format: str = "wav"


class AudioProcessor:
    """
    Audio validation, FFmpeg normalization (16kHz mono .wav), noise/duration checks,
    silence trimming, and Mel-Spectrogram / MFCC feature extraction for CNN inference.
    """

    def __init__(self) -> None:
        self.sample_rate = settings.AUDIO_SAMPLE_RATE
        self.min_duration = settings.MIN_AUDIO_DURATION_SEC
        self.max_duration = settings.MAX_AUDIO_DURATION_SEC
        self.max_size_bytes = settings.max_audio_size_bytes
        self.min_rms = settings.MIN_RMS_ENERGY

    def validate_upload_metadata(
        self,
        filename: str | None,
        content_type: str | None,
        size_bytes: int,
    ) -> str:
        if size_bytes <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File audio kosong. Silakan rekam ulang suara batuk Anda.",
            )
        if size_bytes > self.max_size_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Ukuran file audio melebihi batas maksimal "
                    f"{settings.MAX_AUDIO_SIZE_MB} MB."
                ),
            )

        ext = Path(filename or "recording.webm").suffix.lower() or ".webm"
        mime = (content_type or "").split(";")[0].strip().lower()

        if ext not in ALLOWED_EXTENSIONS and mime not in ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Format audio tidak didukung. Gunakan .wav, .m4a, .webm, .ogg, atau .mp3."
                ),
            )
        return ext

    @staticmethod
    def _find_ffmpeg() -> str | None:
        found = shutil.which("ffmpeg")
        if found:
            return found

        # Windows WinGet & common install fallback (no shell restart needed)
        local_app = Path.home() / "AppData" / "Local" / "Microsoft" / "WinGet" / "Packages"
        if local_app.exists():
            matches = list(local_app.glob("Gyan.FFmpeg*/**/ffmpeg.exe"))
            if matches:
                return str(matches[0])

        for candidate in (
            Path("C:/ffmpeg/bin/ffmpeg.exe"),
            Path("C:/Program Files/ffmpeg/bin/ffmpeg.exe"),
        ):
            if candidate.exists():
                return str(candidate)
        return None

    def _convert_to_wav_ffmpeg(self, raw_bytes: bytes, input_ext: str) -> bytes:
        ffmpeg_bin = self._find_ffmpeg()
        if not ffmpeg_bin:
            if input_ext == ".wav":
                return raw_bytes
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Server belum memiliki FFmpeg untuk mengonversi format non-WAV. "
                    "Silakan kirim file .wav atau jalankan backend melalui Docker."
                ),
            )

        with tempfile.TemporaryDirectory(prefix="tbcough_") as tmp_dir:
            in_path = Path(tmp_dir) / f"input{input_ext}"
            out_path = Path(tmp_dir) / "normalized.wav"
            in_path.write_bytes(raw_bytes)

            cmd = [
                ffmpeg_bin,
                "-y",
                "-i",
                str(in_path),
                "-ac",
                "1",  # mono
                "-ar",
                str(self.sample_rate),  # 16kHz
                "-sample_fmt",
                "s16",
                "-af",
                "highpass=f=80,lowpass=f=7500",  # basic band-pass noise reduction
                str(out_path),
            ]
            proc = subprocess.run(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=15,
                check=False,
            )
            if proc.returncode != 0 or not out_path.exists():
                logger.warning("FFmpeg conversion failed: %s", proc.stderr.decode(errors="ignore"))
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="File audio tidak dapat diproses atau rusak. Silakan rekam ulang.",
                )
            return out_path.read_bytes()

    def _decode_wav_bytes(self, wav_bytes: bytes) -> tuple[np.ndarray, int]:
        try:
            import soundfile as sf

            data, sr = sf.read(io.BytesIO(wav_bytes), dtype="float32", always_2d=False)
            if data.ndim > 1:
                data = np.mean(data, axis=1)
            return data.astype(np.float32), int(sr)
        except Exception:
            # Fallback stdlib wave reader for 16-bit PCM WAV
            try:
                with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
                    sr = wf.getframerate()
                    channels = wf.getnchannels()
                    sample_width = wf.getsampwidth()
                    frames = wf.readframes(wf.getnframes())
                if sample_width == 2:
                    audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
                elif sample_width == 4:
                    audio = np.frombuffer(frames, dtype=np.int32).astype(np.float32) / 2147483648.0
                else:
                    raise ValueError(f"Unsupported sample width: {sample_width}")
                if channels > 1:
                    audio = audio.reshape(-1, channels).mean(axis=1)
                return audio, int(sr)
            except Exception as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Gagal membaca data WAV: {exc}",
                ) from exc

    def _resample_if_needed(self, audio: np.ndarray, sr: int) -> np.ndarray:
        if sr == self.sample_rate:
            return audio
        try:
            import librosa

            return librosa.resample(audio, orig_sr=sr, target_sr=self.sample_rate).astype(
                np.float32
            )
        except Exception:
            duration = len(audio) / max(sr, 1)
            target_len = max(1, int(round(duration * self.sample_rate)))
            x_old = np.linspace(0.0, 1.0, num=len(audio), endpoint=False)
            x_new = np.linspace(0.0, 1.0, num=target_len, endpoint=False)
            return np.interp(x_new, x_old, audio).astype(np.float32)

    def _trim_silence(self, audio: np.ndarray) -> np.ndarray:
        if audio.size == 0:
            return audio
        try:
            import librosa

            trimmed, _ = librosa.effects.trim(audio, top_db=28)
            return trimmed if trimmed.size > 0 else audio
        except Exception:
            threshold = max(np.max(np.abs(audio)) * 0.03, 1e-4)
            active = np.where(np.abs(audio) > threshold)[0]
            if active.size == 0:
                return audio
            return audio[active[0] : active[-1] + 1]

    def _compute_noise_metrics(self, audio: np.ndarray) -> tuple[float, float]:
        rms_total = float(np.sqrt(np.mean(np.square(audio)) + 1e-12))

        frame_len = max(int(self.sample_rate * 0.025), 1)
        num_frames = len(audio) // frame_len
        if num_frames < 4:
            return rms_total, 15.0 if rms_total >= self.min_rms else 0.0

        frames = audio[: num_frames * frame_len].reshape(num_frames, frame_len)
        frame_energy = np.mean(np.square(frames), axis=1) + 1e-12
        noise_floor = float(np.percentile(frame_energy, 15))
        signal_peak = float(np.percentile(frame_energy, 90))
        snr_db = float(10.0 * np.log10(max(signal_peak, 1e-12) / max(noise_floor, 1e-12)))
        return rms_total, snr_db

    def _extract_features(self, audio: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        target_h, target_w = 64, 128
        try:
            import librosa

            mel = librosa.feature.melspectrogram(
                y=audio,
                sr=self.sample_rate,
                n_fft=1024,
                hop_length=256,
                n_mels=target_h,
                fmin=50,
                fmax=self.sample_rate // 2,
            )
            mel_db = librosa.power_to_db(mel, ref=np.max)
            mfcc = librosa.feature.mfcc(
                S=mel_db,
                n_mfcc=40,
            )
            mfcc_summary = np.mean(mfcc, axis=1).astype(np.float32)
        except Exception:
            # Lightweight NumPy STFT fallback if librosa is unavailable
            frame_size = 512
            hop = 256
            if len(audio) < frame_size:
                audio = np.pad(audio, (0, frame_size - len(audio)))
            n_frames = max(1, 1 + (len(audio) - frame_size) // hop)
            window = np.hanning(frame_size)
            spec = np.zeros((target_h, n_frames), dtype=np.float32)
            for i in range(n_frames):
                seg = audio[i * hop : i * hop + frame_size] * window
                mag = np.abs(np.fft.rfft(seg))[: frame_size // 2]
                spec[:, i] = np.interp(
                    np.linspace(0, len(mag) - 1, target_h),
                    np.arange(len(mag)),
                    mag,
                )
            mel_db = 20.0 * np.log10(np.maximum(spec, 1e-6))
            mfcc_summary = np.mean(mel_db[:40, :], axis=1).astype(np.float32)

        # Pad or crop width to fixed 128 frames for CNN input
        if mel_db.shape[1] < target_w:
            pad_w = target_w - mel_db.shape[1]
            mel_db = np.pad(mel_db, ((0, 0), (0, pad_w)), mode="constant", constant_values=mel_db.min())
        else:
            mel_db = mel_db[:, :target_w]

        # Z-score normalization
        mean = float(np.mean(mel_db))
        std = float(np.std(mel_db)) + 1e-6
        norm_mel = ((mel_db - mean) / std).astype(np.float32)
        return norm_mel[np.newaxis, np.newaxis, :, :], mfcc_summary

    def process(
        self,
        raw_bytes: bytes,
        filename: str | None = None,
        content_type: str | None = None,
    ) -> ProcessedAudio:
        """Full validation + normalization + noise check + feature extraction pipeline."""
        ext = self.validate_upload_metadata(filename, content_type, len(raw_bytes))
        wav_bytes = self._convert_to_wav_ffmpeg(raw_bytes, ext)

        waveform, sr = self._decode_wav_bytes(wav_bytes)
        waveform = self._resample_if_needed(waveform, sr)

        if waveform.size == 0 or not np.isfinite(waveform).all():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Sinyal audio tidak valid. Silakan rekam ulang.",
            )

        original_duration = len(waveform) / float(self.sample_rate)

        # Validate duration before trimming so brief coughs inside 2-5s recordings pass
        if original_duration < self.min_duration:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Durasi audio kurang ({original_duration:.2f} detik). "
                    f"Rekam suara batuk minimal {self.min_duration:.0f} detik."
                ),
            )
        # Allow minor browser MediaRecorder flush jitter (up to +0.5s), then clamp to max
        if original_duration > self.max_duration + 0.5:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Durasi audio terlalu panjang ({original_duration:.2f} detik). "
                    f"Batas maksimal adalah {self.max_duration:.0f} detik."
                ),
            )
        if original_duration > self.max_duration:
            max_samples = int(self.max_duration * self.sample_rate)
            waveform = waveform[:max_samples]
            original_duration = self.max_duration

        # Normalize peak amplitude slightly for consistent energy metrics
        peak = float(np.max(np.abs(waveform)))
        if peak < self.min_rms:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Audio terlalu sunyi atau tidak ada suara batuk yang terdeteksi. "
                    "Pastikan mikrofon aktif dan dekatkan ke sumber suara, lalu rekam ulang."
                ),
            )

        rms_energy, snr_db = self._compute_noise_metrics(waveform)
        if rms_energy < self.min_rms:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Energi suara terlalu rendah. Dekatkan mikrofon saat batuk dan rekam ulang."
                ),
            )

        # Reject severely noisy constant background (very flat energy with high RMS)
        if snr_db < 3.0 and rms_energy > 0.08:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Audio terlalu bising (noise latar tinggi). "
                    "Coba rekam di ruangan yang lebih tenang dan klik Rekam Ulang."
                ),
            )

        trimmed = self._trim_silence(waveform)
        # Keep trimmed only if still substantial; otherwise fall back to full clip
        if len(trimmed) / float(self.sample_rate) >= 0.4:
            feature_wave = trimmed
        else:
            feature_wave = waveform

        features, mfcc_summary = self._extract_features(feature_wave)

        # Ensure stored wav_bytes are clean 16kHz mono PCM16
        pcm16 = np.clip(waveform, -1.0, 1.0)
        pcm16_int = (pcm16 * 32767.0).astype(np.int16)
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(self.sample_rate)
            wf.writeframes(pcm16_int.tobytes())
        normalized_wav_bytes = buf.getvalue()

        return ProcessedAudio(
            wav_bytes=normalized_wav_bytes,
            waveform=waveform,
            sample_rate=self.sample_rate,
            duration_sec=round(original_duration, 2),
            original_duration_sec=round(original_duration, 2),
            rms_energy=round(rms_energy, 5),
            snr_db=round(snr_db, 2),
            features=features,
            mfcc_summary=mfcc_summary,
            output_format="wav",
        )


audio_processor = AudioProcessor()

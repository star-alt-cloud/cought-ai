import hashlib
import json
import logging
import math
from pathlib import Path
from typing import Optional

import numpy as np

from app.core.config import settings

logger = logging.getLogger(__name__)


def extract_acoustic_descriptor(audio: np.ndarray, sample_rate: int = 16000) -> np.ndarray:
    """
    Compact, shift-invariant 154-dim acoustic descriptor matching
    scripts/train_from_coswara.py for pure-NumPy neural inference.
    """
    target_h = 64
    frame_size = 512
    hop = 256
    if audio.size < frame_size:
        audio = np.pad(audio, (0, frame_size - audio.size))
    n_frames = max(1, 1 + (audio.size - frame_size) // hop)
    window = np.hanning(frame_size).astype(np.float32)

    idx = np.arange(frame_size)[None, :] + (np.arange(n_frames) * hop)[:, None]
    frames = audio[idx] * window[None, :]
    mags = np.abs(np.fft.rfft(frames, axis=1))[:, : frame_size // 2]

    spec = mags.reshape(n_frames, target_h, 4).mean(axis=2).T
    mel_db = 20.0 * np.log10(np.maximum(spec, 1e-6))
    mean_db = float(np.mean(mel_db))
    std_db = float(np.std(mel_db)) + 1e-6
    norm_mel = ((mel_db - mean_db) / std_db).astype(np.float32)

    band_mean = norm_mel.mean(axis=1)
    band_std = norm_mel.std(axis=1)

    frame_rms = np.sqrt(np.mean(np.square(frames), axis=1) + 1e-12)
    qs = np.linspace(5, 95, 16)
    env_q = np.percentile(frame_rms, qs).astype(np.float32)
    env_q = env_q / (float(np.max(env_q)) + 1e-6)

    zcr = float(np.mean(np.abs(np.diff(np.signbit(audio).astype(np.float32)))))
    rms_all = float(np.sqrt(np.mean(np.square(audio)) + 1e-12))
    peak = float(np.max(np.abs(audio)) + 1e-6)
    crest = float(peak / (rms_all + 1e-6))
    freqs = np.linspace(0.0, sample_rate / 2.0, target_h, dtype=np.float32)
    power = np.maximum(spec.mean(axis=1), 1e-9)
    power_sum = float(np.sum(power))
    centroid = float(np.sum(freqs * power) / power_sum) / (sample_rate / 2.0)
    bw = float(np.sqrt(np.sum(((freqs / (sample_rate / 2.0) - centroid) ** 2) * power) / power_sum))
    high_low = float(np.mean(power[32:]) / (np.mean(power[:32]) + 1e-9))
    flatness = float(np.exp(np.mean(np.log(power))) / (np.mean(power) + 1e-9))
    snr_est = float(
        10.0
        * math.log10(
            max(float(np.percentile(frame_rms**2, 90)), 1e-12)
            / max(float(np.percentile(frame_rms**2, 15)), 1e-12)
        )
    )

    globals_vec = np.array(
        [
            mean_db / 40.0,
            std_db / 20.0,
            zcr,
            rms_all,
            crest / 15.0,
            centroid,
            bw,
            min(high_low, 5.0) / 5.0,
            flatness,
            np.clip(snr_est, 0.0, 60.0) / 60.0,
        ],
        dtype=np.float32,
    )
    return np.concatenate([band_mean, band_std, env_q, globals_vec], axis=0)


class AIInferenceEngine:
    """
    Singleton inference wrapper loaded ONCE during FastAPI startup (lifespan)
    so end-to-end pre-screening latency stays well under 5 seconds.

    Priority order:
      1. ONNX Runtime (.onnx)
      2. PyTorch TorchScript (.pt)
      3. Trained NumPy Acoustic MLP (.npz) from real Coswara cough recordings
      4. Deterministic acoustic heuristic fallback
    """

    def __init__(self) -> None:
        self._onnx_session = None
        self._npz_weights: Optional[dict[str, np.ndarray]] = None
        self._input_name: Optional[str] = None
        self._loaded_model_path: Optional[str] = None
        self._model_version: str = "v1.0.0-baseline"
        self._inference_mode: str = "mock-cnn-fallback"

    @property
    def inference_mode(self) -> str:
        return self._inference_mode

    @property
    def model_version(self) -> str:
        return self._model_version

    def _discover_default_model_path(self) -> Optional[Path]:
        if settings.MODEL_PATH:
            explicit = Path(settings.MODEL_PATH)
            if explicit.exists():
                return explicit

        store_dir = Path(settings.MODELS_STORE_DIR)
        if store_dir.exists():
            onnx_files = sorted(store_dir.glob("*.onnx"), key=lambda p: p.stat().st_mtime, reverse=True)
            if onnx_files:
                return onnx_files[0]
            npz_files = sorted(store_dir.glob("*.npz"), key=lambda p: p.stat().st_mtime, reverse=True)
            if npz_files:
                return npz_files[0]
        return None

    def load_model(self, model_path: Optional[str] = None, version: Optional[str] = None) -> None:
        """Load AI model into memory at startup or on hot-reload."""
        if version:
            self._model_version = version

        candidate = Path(model_path) if model_path else self._discover_default_model_path()
        if candidate is None or not candidate.exists():
            self._onnx_session = None
            self._npz_weights = None
            self._loaded_model_path = None
            self._inference_mode = "mock-cnn-fallback"
            logger.info(
                "No model weight file found. AIInferenceEngine running in '%s' mode (version=%s).",
                self._inference_mode,
                self._model_version,
            )
            return

        if candidate.suffix.lower() == ".onnx":
            try:
                import onnxruntime as ort

                self._onnx_session = ort.InferenceSession(
                    str(candidate),
                    providers=["CPUExecutionProvider"],
                )
                self._npz_weights = None
                self._input_name = self._onnx_session.get_inputs()[0].name
                self._loaded_model_path = str(candidate)
                self._inference_mode = "onnx-cnn"
                logger.info(
                    "Loaded ONNX CNN model from %s (input=%s, version=%s).",
                    candidate,
                    self._input_name,
                    self._model_version,
                )
                return
            except Exception as exc:
                logger.warning(
                    "Failed to load ONNX model %s (%s). Falling back to next engine.",
                    candidate,
                    exc,
                )

        elif candidate.suffix.lower() == ".npz":
            try:
                data = np.load(str(candidate))
                self._npz_weights = {
                    "mu": data["mu"].astype(np.float32),
                    "sigma": data["sigma"].astype(np.float32),
                    "W1": data["W1"].astype(np.float32),
                    "b1": data["b1"].astype(np.float32),
                    "W2": data["W2"].astype(np.float32),
                    "b2": data["b2"].astype(np.float32),
                }
                self._onnx_session = None
                self._loaded_model_path = str(candidate)
                self._inference_mode = "trained-acoustic-mlp"

                meta_path = candidate.with_name(f"{candidate.stem}_meta.json")
                if not version and meta_path.exists():
                    meta = json.loads(meta_path.read_text(encoding="utf-8"))
                    if meta.get("versi"):
                        self._model_version = str(meta["versi"])

                logger.info(
                    "Loaded trained acoustic MLP model from %s (version=%s).",
                    candidate,
                    self._model_version,
                )
                return
            except Exception as exc:
                logger.warning("Failed to load .npz model %s: %s", candidate, exc)

        elif candidate.suffix.lower() == ".pt":
            try:
                import torch  # type: ignore

                self._torch_model = torch.jit.load(str(candidate), map_location="cpu")
                self._torch_model.eval()
                self._onnx_session = None
                self._npz_weights = None
                self._loaded_model_path = str(candidate)
                self._inference_mode = "pytorch-cnn"
                logger.info("Loaded PyTorch TorchScript model from %s.", candidate)
                return
            except Exception as exc:
                logger.warning(
                    "PyTorch model loading unavailable (%s). Falling back to mock inference.",
                    exc,
                )

        self._onnx_session = None
        self._npz_weights = None
        self._inference_mode = "mock-cnn-fallback"

    def predict(
        self,
        mel_features: np.ndarray,
        mfcc_summary: Optional[np.ndarray] = None,
        rms_energy: float = 0.05,
        snr_db: float = 12.0,
        waveform: Optional[np.ndarray] = None,
        sample_rate: int = 16000,
    ) -> float:
        """Return acoustic respiratory/TB risk probability P_audio in [0.0, 1.0]."""
        if self._inference_mode == "onnx-cnn" and self._onnx_session is not None:
            try:
                outputs = self._onnx_session.run(
                    None,
                    {self._input_name: mel_features.astype(np.float32)},
                )
                raw = np.asarray(outputs[0]).flatten()
                if raw.size >= 2:
                    exp = np.exp(raw - np.max(raw))
                    prob = float(exp[1] / np.sum(exp))
                else:
                    val = float(raw[0])
                    prob = val if 0.0 <= val <= 1.0 else float(1.0 / (1.0 + np.exp(-val)))
                return round(float(np.clip(prob, 0.0, 1.0)), 4)
            except Exception as exc:
                logger.error("ONNX inference error (%s); using fallback score.", exc)

        if self._inference_mode == "trained-acoustic-mlp" and self._npz_weights is not None and waveform is not None:
            try:
                desc = extract_acoustic_descriptor(waveform, sample_rate=sample_rate)
                w = self._npz_weights
                x = (desc - w["mu"]) / (w["sigma"] + 1e-6)
                h = np.maximum(0.0, x @ w["W1"] + w["b1"])
                logit = float((h @ w["W2"] + w["b2"]).ravel()[0])
                prob = float(1.0 / (1.0 + np.exp(-np.clip(logit, -30.0, 30.0))))
                return round(float(np.clip(prob, 0.02, 0.98)), 4)
            except Exception as exc:
                logger.error("Acoustic MLP inference error (%s); using fallback score.", exc)

        if self._inference_mode == "pytorch-cnn" and hasattr(self, "_torch_model"):
            try:
                import torch  # type: ignore

                with torch.no_grad():
                    tensor = torch.from_numpy(mel_features.astype(np.float32))
                    out = self._torch_model(tensor).numpy().flatten()
                if out.size >= 2:
                    exp = np.exp(out - np.max(out))
                    prob = float(exp[1] / np.sum(exp))
                else:
                    val = float(out[0])
                    prob = val if 0.0 <= val <= 1.0 else float(1.0 / (1.0 + np.exp(-val)))
                return round(float(np.clip(prob, 0.0, 1.0)), 4)
            except Exception as exc:
                logger.error("PyTorch inference error (%s); using fallback score.", exc)

        # Deterministic heuristic fallback when no trained model weights exist
        high_band_ratio = float(np.mean(np.abs(mel_features[:, :, 32:, :])))
        low_band_ratio = float(np.mean(np.abs(mel_features[:, :, :32, :]))) + 1e-6
        band_balance = float(np.clip(high_band_ratio / low_band_ratio, 0.2, 2.5))

        digest = hashlib.sha256(
            mel_features[:, :, :8, :16].round(2).tobytes()
        ).digest()
        jitter = (digest[0] / 255.0 - 0.5) * 0.18

        mfcc_spread = float(np.std(mfcc_summary)) if mfcc_summary is not None and mfcc_summary.size else 10.0
        base_score = (
            0.28
            + 0.18 * np.clip((band_balance - 0.4) / 1.4, 0.0, 1.0)
            + 0.16 * np.clip(rms_energy / 0.18, 0.0, 1.0)
            + 0.10 * np.clip((mfcc_spread - 5.0) / 35.0, 0.0, 1.0)
            + 0.06 * np.clip(snr_db / 30.0, 0.0, 1.0)
            + jitter
        )
        return round(float(np.clip(base_score, 0.08, 0.94)), 4)


ai_engine = AIInferenceEngine()

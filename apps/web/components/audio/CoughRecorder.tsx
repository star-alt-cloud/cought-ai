"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  AudioWaveform,
  CheckCircle2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Upload,
} from "lucide-react";
import WaveSurfer from "wavesurfer.js";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import {
  MAX_AUDIO_DURATION_SEC,
  MAX_AUDIO_SIZE_BYTES,
  MAX_AUDIO_SIZE_MB,
  MIN_AUDIO_DURATION_SEC,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

interface CoughRecorderProps {
  onSubmitAudio: (blob: Blob, filename: string, durationSec: number) => Promise<void>;
  isSubmitting?: boolean;
  serverError?: string | null;
  onClearServerError?: () => void;
}

export function CoughRecorder({
  onSubmitAudio,
  isSubmitting = false,
  serverError = null,
  onClearServerError,
}: CoughRecorderProps) {
  const [status, setStatus] = useState<"idle" | "recording" | "ready">("idle");
  const [duration, setDuration] = useState<number>(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioName, setAudioName] = useState<string>("batuk.webm");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);

  // Live canvas waveform during recording
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  // WaveSurfer playback container after recording
  const waveformRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanupRecordingStream = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => null);
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupRecordingStream();
      wsRef.current?.destroy();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize WaveSurfer when preview audioUrl is ready
  useEffect(() => {
    if (!audioUrl || !waveformRef.current || status !== "ready") return;

    wsRef.current?.destroy();
    const ws = WaveSurfer.create({
      container: waveformRef.current,
      waveColor: "#99F6E4",
      progressColor: "#14B8A6",
      cursorColor: "#0F4C5C",
      barWidth: 3,
      barGap: 3,
      barRadius: 99,
      height: 88,
      normalize: true,
    });
    ws.load(audioUrl);
    ws.on("finish", () => setIsPlaying(false));
    ws.on("ready", () => {
      const wsDur = ws.getDuration();
      if (wsDur > 0 && Number.isFinite(wsDur)) {
        setDuration(Number(wsDur.toFixed(2)));
      }
    });
    wsRef.current = ws;

    return () => {
      ws.destroy();
    };
  }, [audioUrl, status]);

  const drawLiveWaveform = () => {
    const canvas = liveCanvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bufferLen = analyser.frequencyBinCount;
    const data = new Uint8Array(bufferLen);

    const render = () => {
      if (!analyserRef.current) return;
      rafRef.current = requestAnimationFrame(render);
      analyser.getByteFrequencyData(data);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const bars = 48;
      const step = Math.floor(bufferLen / bars);
      const barW = canvas.width / bars - 3;

      for (let i = 0; i < bars; i++) {
        const val = data[i * step] / 255;
        const barH = Math.max(8, val * (canvas.height - 16));
        const x = i * (barW + 3);
        const y = (canvas.height - barH) / 2;

        const grad = ctx.createLinearGradient(0, y, 0, y + barH);
        grad.addColorStop(0, "#14B8A6");
        grad.addColorStop(1, "#0F4C5C");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 999);
        ctx.fill();
      }
    };
    render();
  };

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    cleanupRecordingStream();
  }, [cleanupRecordingStream]);

  const startRecording = async () => {
    setLocalError(null);
    onClearServerError?.();
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setAudioBlob(null);
    setDuration(0);
    setIsPlaying(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setLocalError(
        "Browser Anda tidak mendukung akses mikrofon langsung. Gunakan tombol Unggah File Audio (.wav / .m4a / .webm)."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      const mimeOptions = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ];
      const supportedMime = mimeOptions.find((m) =>
        typeof MediaRecorder !== "undefined" ? MediaRecorder.isTypeSupported(m) : false
      );

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const elapsed = (Date.now() - startTimeRef.current) / 1000;
        const mime = recorder.mimeType || "audio/webm";
        const ext = mime.includes("ogg") ? "ogg" : mime.includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(chunksRef.current, { type: mime });

        if (elapsed < MIN_AUDIO_DURATION_SEC) {
          setStatus("idle");
          setDuration(Number(elapsed.toFixed(2)));
          setLocalError(
            `Durasi audio kurang (${elapsed.toFixed(1)} detik). Minimal perekaman adalah 2 detik. Silakan rekam ulang.`
          );
          return;
        }
        if (blob.size > MAX_AUDIO_SIZE_BYTES) {
          setStatus("idle");
          setLocalError(`Ukuran file melebihi batas maksimal ${MAX_AUDIO_SIZE_MB} MB.`);
          return;
        }

        const nextUrl = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioName(`batuk_${Date.now()}.${ext}`);
        setAudioUrl(nextUrl);
        setDuration(Math.min(MAX_AUDIO_DURATION_SEC, Number(elapsed.toFixed(2))));
        setStatus("ready");
      };

      // Setup Web Audio API analyser for real-time Teal-Cyan waveform
      const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioContextCtor();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      analyserRef.current = analyser;

      startTimeRef.current = Date.now();
      recorder.start(100);
      setStatus("recording");
      setTimeout(drawLiveWaveform, 60);

      timerRef.current = setInterval(() => {
        const elapsed = (Date.now() - startTimeRef.current) / 1000;
        setDuration(Math.min(MAX_AUDIO_DURATION_SEC, Number(elapsed.toFixed(2))));
        if (elapsed >= MAX_AUDIO_DURATION_SEC) {
          stopRecording();
        }
      }, 80);
    } catch {
      setLocalError(
        "Izin mikrofon ditolak atau tidak tersedia. Aktifkan izin mikrofon di browser Anda atau unggah file audio secara manual."
      );
    }
  };

  const handleFileUpload = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    setLocalError(null);
    onClearServerError?.();

    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      setLocalError(`Ukuran file terlalu besar. Maksimal ${MAX_AUDIO_SIZE_MB} MB.`);
      return;
    }
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const nextUrl = URL.createObjectURL(file);
    setAudioBlob(file);
    setAudioName(file.name);
    setAudioUrl(nextUrl);
    setDuration(0);
    setStatus("ready");
    ev.target.value = "";
  };

  const handleReset = () => {
    wsRef.current?.stop();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setDuration(0);
    setIsPlaying(false);
    setLocalError(null);
    onClearServerError?.();
    setStatus("idle");
  };

  const handleTogglePlay = () => {
    if (!wsRef.current) return;
    wsRef.current.playPause();
    setIsPlaying(wsRef.current.isPlaying());
  };

  const handleSubmit = async () => {
    if (!audioBlob) return;
    setLocalError(null);
    if (duration > 0 && duration < MIN_AUDIO_DURATION_SEC) {
      setLocalError("Durasi audio kurang (minimal 2 detik). Silakan rekam ulang.");
      return;
    }
    await onSubmitAudio(audioBlob, audioName, duration || 3.0);
  };

  const displayError = localError || serverError;
  const progressPct = Math.min(100, (duration / MAX_AUDIO_DURATION_SEC) * 100);

  return (
    <div className="space-y-6">
      {/* Visualizer Capsule Area */}
      <div
        className={cn(
          "relative rounded-3xl border p-6 transition-all",
          status === "recording"
            ? "border-clinical-teal bg-teal-50/50 ring-4 ring-teal-500/10"
            : "border-slate-200/80 bg-gradient-to-br from-[#F0FDFA] to-white"
        )}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-clinical-deep">
            <AudioWaveform className="h-4 w-4 text-clinical-teal" />
            {status === "recording"
              ? "Sedang Merekam..."
              : status === "ready"
              ? "Pratinjau Gelombang Suara"
              : "Siap Merekam Suara Batuk"}
          </div>
          <span
            className={cn(
              "rounded-full px-3 py-1 font-mono text-xs font-bold",
              status === "recording"
                ? "bg-red-50 text-red-600 animate-pulse"
                : duration >= MIN_AUDIO_DURATION_SEC
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-600"
            )}
          >
            {duration.toFixed(1)}s / {MAX_AUDIO_DURATION_SEC.toFixed(0)}s
          </span>
        </div>

        {/* Waveform Stage */}
        <div className="flex min-h-[104px] items-center justify-center">
          {status === "recording" && (
            <canvas ref={liveCanvasRef} width={640} height={96} className="h-24 w-full" />
          )}
          {status === "ready" && (
            <div ref={waveformRef} className="w-full" />
          )}
          {status === "idle" && (
            <div className="flex flex-col items-center gap-2 py-4 text-center text-clinical-muted">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-clinical-teal shadow-sm">
                <Mic className="h-6 w-6" />
              </div>
              <p className="text-sm">
                Tekan tombol <strong className="text-clinical-deep">Mulai Rekam</strong> dan batuk
                secara natural selama <strong>2–5 detik</strong>.
              </p>
            </div>
          )}
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-100",
              duration >= MIN_AUDIO_DURATION_SEC ? "bg-clinical-teal" : "bg-amber-400"
            )}
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
          <span>0s</span>
          <span>Min. 2s</span>
          <span>Auto-stop 5s</span>
        </div>
      </div>

      {/* Friendly error alert with retry */}
      {displayError && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-[#FEF2F2] p-4 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
          <div className="flex-1">
            <p className="font-semibold">Audio Perlu Direkam Ulang</p>
            <p className="mt-0.5 text-red-600">{displayError}</p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-red-600 shadow-sm ring-1 ring-red-200 hover:bg-red-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Rekam Ulang
            </button>
          </div>
        </div>
      )}

      {/* Action Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {status === "idle" && (
          <>
            <CapsuleButton size="lg" onClick={startRecording}>
              <Mic className="h-5 w-5" />
              Mulai Rekam
            </CapsuleButton>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.wav,.m4a,.webm,.ogg,.mp3"
              onChange={handleFileUpload}
              className="hidden"
            />
            <CapsuleButton
              variant="outline"
              size="lg"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              Unggah File Audio
            </CapsuleButton>
          </>
        )}

        {status === "recording" && (
          <CapsuleButton variant="danger" size="lg" onClick={stopRecording}>
            <Square className="h-4 w-4 fill-current" />
            Hentikan Rekaman
          </CapsuleButton>
        )}

        {status === "ready" && (
          <>
            <CapsuleButton variant="soft" onClick={handleTogglePlay} disabled={isSubmitting}>
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isPlaying ? "Jeda" : "Putar Ulang"}
            </CapsuleButton>
            <CapsuleButton variant="outline" onClick={handleReset} disabled={isSubmitting}>
              <RotateCcw className="h-4 w-4" />
              Rekam Ulang
            </CapsuleButton>
            <CapsuleButton
              size="lg"
              onClick={handleSubmit}
              isLoading={isSubmitting}
              disabled={isSubmitting}
            >
              <CheckCircle2 className="h-5 w-5" />
              {isSubmitting ? "Menganalisis Audio..." : "Kirim & Analisis"}
            </CapsuleButton>
          </>
        )}
      </div>

      {/* Tips pill list */}
      <div className="flex flex-wrap justify-center gap-2 text-xs text-clinical-muted">
        <span className="rounded-full bg-white/80 px-3 py-1.5 border border-slate-200/80">
          Ruangan tenang
        </span>
        <span className="rounded-full bg-white/80 px-3 py-1.5 border border-slate-200/80">
          Jarak mikrofon ±15–20 cm
        </span>
        <span className="rounded-full bg-white/80 px-3 py-1.5 border border-slate-200/80">
          Format .wav / .m4a / .webm (Maks. 5 MB)
        </span>
      </div>
    </div>
  );
}

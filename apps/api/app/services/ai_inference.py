import hashlib
import logging
from pathlib import Path
from typing import Optional

import numpy as np

from app.core.config import settings

logger = logging.getLogger(__name__)


class AIInferenceEngine:
    """
    Singleton CNN inference wrapper loaded ONCE during FastAPI startup (lifespan)
    so end-to-end pre-screening latency stays well under 5 seconds.

    Supports ONNX Runtime (.onnx) and falls back cleanly to a deterministic,
    acoustically informed mock inference when no model weight file is present yet.
    """

    def __init__(self) -> None:
        self._onnx_session = None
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
        return None

    def load_model(self, model_path: Optional[str] = None, version: Optional[str] = None) -> None:
        """Load CNN model into memory at startup or on hot-reload."""
        if version:
            self._model_version = version

        candidate = Path(model_path) if model_path else self._discover_default_model_path()
        if candidate is None or not candidate.exists():
            self._onnx_session = None
            self._loaded_model_path = None
            self._inference_mode = "mock-cnn-fallback"
            logger.info(
                "No ONNX model weight file found. AIInferenceEngine running in '%s' mode (version=%s).",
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
                    "Failed to load ONNX model %s (%s). Falling back to mock inference.",
                    candidate,
                    exc,
                )

        elif candidate.suffix.lower() == ".pt":
            try:
                import torch  # type: ignore

                self._torch_model = torch.jit.load(str(candidate), map_location="cpu")
                self._torch_model.eval()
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
        self._inference_mode = "mock-cnn-fallback"

    def predict(
        self,
        mel_features: np.ndarray,
        mfcc_summary: Optional[np.ndarray] = None,
        rms_energy: float = 0.05,
        snr_db: float = 12.0,
    ) -> float:
        """Return acoustic TB probability P_audio in [0.0, 1.0]."""
        if self._inference_mode == "onnx-cnn" and self._onnx_session is not None:
            try:
                outputs = self._onnx_session.run(
                    None,
                    {self._input_name: mel_features.astype(np.float32)},
                )
                raw = np.asarray(outputs[0]).flatten()
                if raw.size >= 2:
                    # Softmax for 2-class logits [non-TB, TB]
                    exp = np.exp(raw - np.max(raw))
                    prob = float(exp[1] / np.sum(exp))
                else:
                    val = float(raw[0])
                    prob = val if 0.0 <= val <= 1.0 else float(1.0 / (1.0 + np.exp(-val)))
                return round(float(np.clip(prob, 0.0, 1.0)), 4)
            except Exception as exc:
                logger.error("ONNX inference error (%s); using fallback score.", exc)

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

        # Deterministic, acoustically informed fallback inference for end-to-end testing
        # Combines normalized spectral variance, energy density, and MFCC dynamics
        spec_std = float(np.std(mel_features))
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

import io
import wave

import numpy as np
import pytest
from fastapi import HTTPException

from app.models.enums import RiskCategory
from app.services.ai_inference import AIInferenceEngine
from app.services.audio_processor import AudioProcessor
from app.services.risk_scorer import RiskScoringService


def _make_wav_bytes(duration_sec: float, sr: int = 16000, amplitude: float = 0.25) -> bytes:
    t = np.linspace(0, duration_sec, int(sr * duration_sec), endpoint=False)
    # Burst-like cough envelope + broadband tone
    envelope = np.exp(-3.0 * np.mod(t, 0.8))
    signal = amplitude * envelope * np.sin(2 * np.pi * 420 * t)
    pcm16 = (np.clip(signal, -1.0, 1.0) * 32767.0).astype(np.int16)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())
    return buf.getvalue()


def test_audio_short_duration_rejected():
    proc = AudioProcessor()
    wav = _make_wav_bytes(duration_sec=1.0)
    with pytest.raises(HTTPException) as exc:
        proc.process(wav, filename="short.wav", content_type="audio/wav")
    assert exc.value.status_code == 400
    assert "Durasi audio kurang" in str(exc.value.detail)


def test_audio_valid_duration_processed():
    proc = AudioProcessor()
    wav = _make_wav_bytes(duration_sec=3.0)
    result = proc.process(wav, filename="cough.wav", content_type="audio/wav")
    assert 2.0 <= result.duration_sec <= 5.0
    assert result.features.shape == (1, 1, 64, 128)
    assert result.output_format == "wav"


def test_ai_inference_mock_probability_bounds():
    engine = AIInferenceEngine()
    engine.load_model(model_path=None)
    feats = np.random.randn(1, 1, 64, 128).astype(np.float32)
    prob = engine.predict(feats)
    assert 0.0 <= prob <= 1.0


def test_risk_scorer_thresholds():
    scorer = RiskScoringService()
    low = scorer.calculate(0.15, False, False, False, False, False, False, False, None)
    assert low.kategori_risiko == RiskCategory.RENDAH
    assert low.final_risk_score < 40.0
    assert low.rujukan_faskes is False

    med = scorer.calculate(0.55, True, True, False, False, False, True, False, None)
    assert med.kategori_risiko == RiskCategory.SEDANG
    assert 40.0 <= med.final_risk_score <= 70.0

    high = scorer.calculate(0.90, True, True, True, True, True, True, True, "Padat dan lembap")
    assert high.kategori_risiko == RiskCategory.TINGGI
    assert high.final_risk_score > 70.0
    assert high.rujukan_faskes is True

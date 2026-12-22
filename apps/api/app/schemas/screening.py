from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict

from app.models.enums import RiskCategory


class SymptomResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    batuk_dahak: bool
    demam: bool
    keringat_malam: bool
    bb_turun: bool


class RiskFactorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    kontak_tbc: bool
    merokok: bool
    riwayat_tbc: bool
    faktor_lingkungan: Optional[str] = None


class CoughAudioResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_audio: int
    id_model: Optional[int] = None
    durasi: float
    format_audio: str
    audio_url: Optional[str] = None
    created_at: datetime


class ScreeningListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_screening: int
    id_user: int
    tanggal: datetime
    audio_probability: float
    symptom_score: float
    risk_factor_score: float
    final_risk_score: float
    kategori_risiko: RiskCategory
    catatan_medis: Optional[str] = None


class ScreeningDetailResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_screening: int
    id_user: int
    tanggal: datetime
    audio_probability: float
    symptom_score: float
    risk_factor_score: float
    final_risk_score: float
    kategori_risiko: RiskCategory
    catatan_medis: Optional[str] = None
    rekomendasi: List[str] = []
    rujukan_faskes: bool = False
    disclaimer: str = (
        "Hasil ini merupakan pre-screening awal berbasis AI, bukan diagnosis medis definitif "
        "maupun pengganti konsultasi dokter."
    )
    inference_mode: Optional[str] = None
    model_version: Optional[str] = None
    processing_time_ms: Optional[int] = None
    symptoms: Optional[SymptomResponse] = None
    risk_factors: Optional[RiskFactorResponse] = None
    cough_audio: Optional[CoughAudioResponse] = None

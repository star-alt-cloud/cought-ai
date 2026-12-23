import time
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.security import get_current_user
from app.core.storage import storage_service
from app.db.session import get_db
from app.models.ai_model import AIModel
from app.models.cough_audio import CoughAudio
from app.models.enums import RiskCategory, UserRole
from app.models.risk_factor import RiskFactor
from app.models.screening import Screening
from app.models.symptom import Symptom
from app.models.user import User
from app.schemas.screening import (
    CoughAudioResponse,
    RiskFactorResponse,
    ScreeningDetailResponse,
    ScreeningListItem,
    SymptomResponse,
)
from app.services.ai_inference import ai_engine
from app.services.audio_processor import audio_processor
from app.services.risk_scorer import risk_scorer

router = APIRouter(prefix="/screenings", tags=["Pre-Screening TBC"])


def _serialize_detail(
    screening: Screening,
    include_presigned: bool = True,
    inference_mode: Optional[str] = None,
    model_version: Optional[str] = None,
    processing_time_ms: Optional[int] = None,
) -> ScreeningDetailResponse:
    batuk_dahak = screening.symptom.batuk_dahak if screening.symptom else False
    kontak_tbc = screening.risk_factor.kontak_tbc if screening.risk_factor else False
    _, rekomendasi, rujukan_faskes = risk_scorer.build_guidance(
        screening.kategori_risiko, batuk_dahak, kontak_tbc
    )

    audio_resp = None
    if screening.cough_audio:
        presigned_url = None
        if include_presigned and screening.cough_audio.file_path:
            presigned_url = storage_service.generate_presigned_url(
                settings.S3_BUCKET_AUDIOS,
                screening.cough_audio.file_path,
            )
        audio_resp = CoughAudioResponse(
            id_audio=screening.cough_audio.id_audio,
            id_model=screening.cough_audio.id_model,
            durasi=float(screening.cough_audio.durasi),
            format_audio=screening.cough_audio.format_audio,
            audio_url=presigned_url,
            created_at=screening.cough_audio.created_at,
        )

    return ScreeningDetailResponse(
        id_screening=screening.id_screening,
        id_user=screening.id_user,
        tanggal=screening.tanggal,
        audio_probability=float(screening.audio_probability),
        symptom_score=float(screening.symptom_score),
        risk_factor_score=float(screening.risk_factor_score),
        final_risk_score=float(screening.final_risk_score),
        kategori_risiko=screening.kategori_risiko,
        catatan_medis=screening.catatan_medis,
        rekomendasi=rekomendasi,
        rujukan_faskes=rujukan_faskes,
        inference_mode=inference_mode,
        model_version=model_version,
        processing_time_ms=processing_time_ms,
        symptoms=(
            SymptomResponse.model_validate(screening.symptom)
            if screening.symptom
            else None
        ),
        risk_factors=(
            RiskFactorResponse.model_validate(screening.risk_factor)
            if screening.risk_factor
            else None
        ),
        cough_audio=audio_resp,
    )


@router.post("", response_model=ScreeningDetailResponse, status_code=status.HTTP_201_CREATED)
async def create_screening(
    audio: UploadFile = File(..., description="Rekaman suara batuk (2-5 detik, maks 5 MB)"),
    batuk_dahak: bool = Form(False),
    demam: bool = Form(False),
    keringat_malam: bool = Form(False),
    bb_turun: bool = Form(False),
    kontak_tbc: bool = Form(False),
    merokok: bool = Form(False),
    riwayat_tbc: bool = Form(False),
    faktor_lingkungan: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ScreeningDetailResponse:
    """
    Endpoint utama Pre-Screening TBC multimodal:
    1. Validasi & normalisasi audio batuk (16kHz mono .wav) via FFmpeg.
    2. Validasi durasi 2.0-5.0 detik & kualitas noise (SNR/RMS).
    3. Ekstraksi Mel-Spectrogram / MFCC & inferensi CNN in-memory.
    4. Kalkulasi Multimodal Risk Score (audio + gejala + faktor risiko).
    5. Simpan metadata ke PostgreSQL & audio privat ke MinIO/S3.
    """
    started = time.perf_counter()

    raw_bytes = await audio.read()
    processed = audio_processor.process(
        raw_bytes=raw_bytes,
        filename=audio.filename,
        content_type=audio.content_type,
    )

    # AI inference (singleton model already loaded at startup)
    audio_probability = ai_engine.predict(
        mel_features=processed.features,
        mfcc_summary=processed.mfcc_summary,
        rms_energy=processed.rms_energy,
        snr_db=processed.snr_db,
        waveform=processed.waveform,
        sample_rate=processed.sample_rate,
    )

    # Multimodal risk scoring
    scoring = risk_scorer.calculate(
        audio_probability=audio_probability,
        batuk_dahak=batuk_dahak,
        demam=demam,
        keringat_malam=keringat_malam,
        bb_turun=bb_turun,
        kontak_tbc=kontak_tbc,
        merokok=merokok,
        riwayat_tbc=riwayat_tbc,
        faktor_lingkungan=faktor_lingkungan,
    )

    # Upload normalized audio to private MinIO/S3 bucket
    now = datetime.now(timezone.utc)
    object_key = (
        f"audios/{now.year:04d}/{now.month:02d}/{current_user.id_user}/{uuid.uuid4().hex}.wav"
    )
    stored_path = storage_service.upload_bytes(
        bucket=settings.S3_BUCKET_AUDIOS,
        object_key=object_key,
        data=processed.wav_bytes,
        content_type="audio/wav",
    )

    # Find active AI model metadata (if any)
    model_result = await db.execute(
        select(AIModel).where(AIModel.is_active.is_(True)).order_by(desc(AIModel.created_at)).limit(1)
    )
    active_model = model_result.scalar_one_or_none()

    # Persist Screening + 1:1 child tables atomically
    screening = Screening(
        id_user=current_user.id_user,
        tanggal=now,
        audio_probability=Decimal(str(scoring.audio_probability)),
        symptom_score=Decimal(str(scoring.symptom_score)),
        risk_factor_score=Decimal(str(scoring.risk_factor_score)),
        final_risk_score=Decimal(str(scoring.final_risk_score)),
        kategori_risiko=scoring.kategori_risiko,
        catatan_medis=scoring.catatan_medis,
    )
    db.add(screening)
    await db.flush()

    symptom = Symptom(
        id_screening=screening.id_screening,
        batuk_dahak=batuk_dahak,
        demam=demam,
        keringat_malam=keringat_malam,
        bb_turun=bb_turun,
    )
    risk_factor = RiskFactor(
        id_screening=screening.id_screening,
        kontak_tbc=kontak_tbc,
        merokok=merokok,
        riwayat_tbc=riwayat_tbc,
        faktor_lingkungan=(faktor_lingkungan or "").strip() or None,
    )
    cough_audio = CoughAudio(
        id_screening=screening.id_screening,
        id_model=active_model.id_model if active_model else None,
        file_path=stored_path,
        durasi=Decimal(str(processed.duration_sec)),
        format_audio=processed.output_format,
    )
    db.add_all([symptom, risk_factor, cough_audio])
    await db.commit()

    # Reload with relationships
    reload_result = await db.execute(
        select(Screening)
        .where(Screening.id_screening == screening.id_screening)
        .options(
            selectinload(Screening.symptom),
            selectinload(Screening.risk_factor),
            selectinload(Screening.cough_audio),
        )
    )
    saved = reload_result.scalar_one()
    elapsed_ms = int((time.perf_counter() - started) * 1000)

    return _serialize_detail(
        saved,
        include_presigned=True,
        inference_mode=ai_engine.inference_mode,
        model_version=active_model.versi if active_model else ai_engine.model_version,
        processing_time_ms=elapsed_ms,
    )


@router.get("/history", response_model=List[ScreeningListItem])
async def get_screening_history(
    kategori: Optional[RiskCategory] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[ScreeningListItem]:
    """Mengambil riwayat pemeriksaan milik pengguna yang sedang login."""
    stmt = (
        select(Screening)
        .where(Screening.id_user == current_user.id_user)
        .order_by(desc(Screening.tanggal))
        .offset(offset)
        .limit(limit)
    )
    if kategori is not None:
        stmt = stmt.where(Screening.kategori_risiko == kategori)

    result = await db.execute(stmt)
    rows = result.scalars().all()
    return [
        ScreeningListItem(
            id_screening=r.id_screening,
            id_user=r.id_user,
            tanggal=r.tanggal,
            audio_probability=float(r.audio_probability),
            symptom_score=float(r.symptom_score),
            risk_factor_score=float(r.risk_factor_score),
            final_risk_score=float(r.final_risk_score),
            kategori_risiko=r.kategori_risiko,
            catatan_medis=r.catatan_medis,
        )
        for r in rows
    ]


@router.get("/{screening_id}", response_model=ScreeningDetailResponse)
async def get_screening_detail(
    screening_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ScreeningDetailResponse:
    """Detail satu transaksi pre-screening (pemilik akun, NAKES, atau ADMIN)."""
    result = await db.execute(
        select(Screening)
        .where(Screening.id_screening == screening_id)
        .options(
            selectinload(Screening.symptom),
            selectinload(Screening.risk_factor),
            selectinload(Screening.cough_audio),
        )
    )
    screening = result.scalar_one_or_none()
    if screening is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Data pre-screening tidak ditemukan.",
        )

    is_privileged = current_user.role in {UserRole.ADMIN, UserRole.NAKES, UserRole.DATA_SCIENTIST}
    if screening.id_user != current_user.id_user and not is_privileged:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Anda tidak memiliki izin mengakses hasil pre-screening ini.",
        )

    model_version = ai_engine.model_version
    if screening.cough_audio and screening.cough_audio.id_model:
        m_res = await db.execute(
            select(AIModel.versi).where(AIModel.id_model == screening.cough_audio.id_model)
        )
        v = m_res.scalar_one_or_none()
        if v:
            model_version = v

    return _serialize_detail(
        screening,
        include_presigned=True,
        inference_mode=ai_engine.inference_mode,
        model_version=model_version,
    )


@router.delete("/{screening_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_screening(
    screening_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Hapus satu riwayat screening milik sendiri (atau oleh ADMIN)."""
    result = await db.execute(
        select(Screening)
        .where(Screening.id_screening == screening_id)
        .options(selectinload(Screening.cough_audio))
    )
    screening = result.scalar_one_or_none()
    if screening is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Data pre-screening tidak ditemukan.",
        )
    if screening.id_user != current_user.id_user and current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Anda tidak memiliki izin menghapus data ini.",
        )

    if screening.cough_audio and screening.cough_audio.file_path:
        storage_service.delete_object(
            settings.S3_BUCKET_AUDIOS,
            screening.cough_audio.file_path,
        )

    await db.delete(screening)
    await db.commit()

"""Idempotent seed script for demo accounts, default AI model, and sample screenings."""

import asyncio
import logging
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password
from app.db.session import AsyncSessionLocal
from app.models import (
    AIModel,
    CoughAudio,
    GenderType,
    RiskCategory,
    RiskFactor,
    Screening,
    Symptom,
    User,
    UserRole,
)

logger = logging.getLogger(__name__)

DEMO_USERS = [
    {
        "nama": "Administrator TBCough",
        "email": "admin@tbcough.ai",
        "password": "AdminPassword123!",
        "usia": 32,
        "jenis_kelamin": GenderType.LAKI_LAKI,
        "role": UserRole.ADMIN,
    },
    {
        "nama": "Dr. Nadia (Data Scientist)",
        "email": "ds@tbcough.ai",
        "password": "ScientistPassword123!",
        "usia": 29,
        "jenis_kelamin": GenderType.PEREMPUAN,
        "role": UserRole.DATA_SCIENTIST,
    },
    {
        "nama": "dr. Budi Santoso, Sp.P",
        "email": "nakes@tbcough.ai",
        "password": "NakesPassword123!",
        "usia": 41,
        "jenis_kelamin": GenderType.LAKI_LAKI,
        "role": UserRole.NAKES,
    },
    {
        "nama": "Raka Pratama",
        "email": "user@tbcough.ai",
        "password": "UserPassword123!",
        "usia": 26,
        "jenis_kelamin": GenderType.LAKI_LAKI,
        "role": UserRole.USER,
    },
]


async def seed_database(session: AsyncSession) -> None:
    created_users: dict[str, User] = {}

    for u_data in DEMO_USERS:
        result = await session.execute(
            select(User).where(User.email == u_data["email"])
        )
        existing = result.scalar_one_or_none()
        if existing:
            created_users[u_data["email"]] = existing
            continue

        user = User(
            nama=u_data["nama"],
            email=u_data["email"],
            password=hash_password(u_data["password"]),
            usia=u_data["usia"],
            jenis_kelamin=u_data["jenis_kelamin"],
            role=u_data["role"],
            is_active=True,
        )
        session.add(user)
        await session.flush()
        created_users[u_data["email"]] = user
        logger.info("Seeded demo user: %s (%s)", user.email, user.role.value)

    # Seed baseline AI Model metadata
    model_result = await session.execute(
        select(AIModel).where(AIModel.versi == "v1.0.0-baseline")
    )
    baseline_model = model_result.scalar_one_or_none()
    if baseline_model is None:
        ds_user = created_users.get("ds@tbcough.ai")
        baseline_model = AIModel(
            nama_model="TBCough-CNN-MelSpec",
            versi="v1.0.0-baseline",
            akurasi=Decimal("84.50"),
            model_file_path="models/v1.0.0-baseline/tbcough_cnn_melspec.onnx",
            is_active=True,
            uploaded_by=ds_user.id_user if ds_user else None,
        )
        session.add(baseline_model)
        await session.flush()
        logger.info("Seeded baseline AI model: %s", baseline_model.versi)

    # Seed sample screenings for demo user if none exist yet
    count_result = await session.execute(select(func.count(Screening.id_screening)))
    total_screenings = count_result.scalar_one()
    demo_user = created_users.get("user@tbcough.ai")

    if total_screenings == 0 and demo_user is not None:
        now = datetime.now(timezone.utc)
        samples = [
            {
                "days_ago": 14,
                "audio_probability": Decimal("0.2200"),
                "symptom_score": Decimal("25.00"),
                "risk_factor_score": Decimal("0.00"),
                "final_risk_score": Decimal("18.50"),
                "kategori_risiko": RiskCategory.RENDAH,
                "catatan_medis": (
                    "Risiko awal rendah. Tetap jaga ventilasi rumah, istirahat cukup, "
                    "dan periksa ke fasilitas kesehatan bila batuk berlanjut lebih dari 2 minggu."
                ),
                "symptoms": dict(batuk_dahak=True, demam=False, keringat_malam=False, bb_turun=False),
                "risks": dict(kontak_tbc=False, merokok=False, riwayat_tbc=False, faktor_lingkungan="Ventilasi baik"),
                "durasi": Decimal("3.20"),
            },
            {
                "days_ago": 6,
                "audio_probability": Decimal("0.5800"),
                "symptom_score": Decimal("50.00"),
                "risk_factor_score": Decimal("50.00"),
                "final_risk_score": Decimal("54.00"),
                "kategori_risiko": RiskCategory.SEDANG,
                "catatan_medis": (
                    "Risiko awal sedang. Disarankan memantau gejala selama beberapa hari "
                    "dan menjadwalkan pemeriksaan dokter di Puskesmas/Klinik terdekat."
                ),
                "symptoms": dict(batuk_dahak=True, demam=True, keringat_malam=False, bb_turun=False),
                "risks": dict(kontak_tbc=False, merokok=True, riwayat_tbc=False, faktor_lingkungan="Kamar kurang pencahayaan"),
                "durasi": Decimal("3.85"),
            },
            {
                "days_ago": 1,
                "audio_probability": Decimal("0.8100"),
                "symptom_score": Decimal("75.00"),
                "risk_factor_score": Decimal("70.00"),
                "final_risk_score": Decimal("77.00"),
                "kategori_risiko": RiskCategory.TINGGI,
                "catatan_medis": (
                    "PERINGATAN: Risiko awal tinggi terdeteksi. Segera kunjungi Puskesmas atau "
                    "Rumah Sakit terdekat untuk pemeriksaan medis definitif (mis. TCM/Sputum BTA). "
                    "Gunakan masker saat berinteraksi dengan orang lain."
                ),
                "symptoms": dict(batuk_dahak=True, demam=True, keringat_malam=True, bb_turun=False),
                "risks": dict(kontak_tbc=True, merokok=True, riwayat_tbc=False, faktor_lingkungan="Lingkungan padat & lembap"),
                "durasi": Decimal("4.10"),
            },
        ]

        for idx, s in enumerate(samples, start=1):
            screening = Screening(
                id_user=demo_user.id_user,
                tanggal=now - timedelta(days=s["days_ago"]),
                audio_probability=s["audio_probability"],
                symptom_score=s["symptom_score"],
                risk_factor_score=s["risk_factor_score"],
                final_risk_score=s["final_risk_score"],
                kategori_risiko=s["kategori_risiko"],
                catatan_medis=s["catatan_medis"],
            )
            session.add(screening)
            await session.flush()

            session.add(Symptom(id_screening=screening.id_screening, **s["symptoms"]))
            session.add(RiskFactor(id_screening=screening.id_screening, **s["risks"]))
            session.add(
                CoughAudio(
                    id_screening=screening.id_screening,
                    id_model=baseline_model.id_model,
                    file_path=f"audios/seed/{demo_user.id_user}/sample_{idx}.wav",
                    durasi=s["durasi"],
                    format_audio="wav",
                )
            )
        logger.info("Seeded %d sample screenings for demo user.", len(samples))

    await session.commit()


async def main() -> None:
    logging.basicConfig(level=logging.INFO)
    async with AsyncSessionLocal() as session:
        await seed_database(session)


if __name__ == "__main__":
    asyncio.run(main())

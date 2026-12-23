import tempfile
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy import desc, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import hash_password, require_roles
from app.core.storage import storage_service
from app.db.session import get_db
from app.models.ai_model import AIModel
from app.models.enums import RiskCategory, UserRole
from app.models.screening import Screening
from app.models.user import User
from app.schemas.admin import (
    AIModelResponse,
    AdminStatsResponse,
    AdminUserCreateRequest,
    AdminUserUpdateRequest,
    DailyTrendPoint,
    RiskDistribution,
)
from app.schemas.user import UserResponse
from app.services.ai_inference import ai_engine

router = APIRouter(prefix="/admin", tags=["Admin & Data Scientist"])


@router.get("/stats", response_model=AdminStatsResponse)
async def get_admin_stats(
    _admin: User = Depends(require_roles([UserRole.ADMIN, UserRole.DATA_SCIENTIST, UserRole.NAKES])),
    db: AsyncSession = Depends(get_db),
) -> AdminStatsResponse:
    """Ringkasan statistik pengguna, total screening, distribusi risiko, dan tren 7 hari terakhir."""
    total_users = (await db.execute(select(func.count(User.id_user)))).scalar_one()
    active_users = (
        await db.execute(select(func.count(User.id_user)).where(User.is_active.is_(True)))
    ).scalar_one()
    total_screenings = (
        await db.execute(select(func.count(Screening.id_screening)))
    ).scalar_one()
    avg_score_raw = (
        await db.execute(select(func.avg(Screening.final_risk_score)))
    ).scalar_one()
    average_risk_score = round(float(avg_score_raw), 2) if avg_score_raw is not None else 0.0

    # Distribution by category
    dist_rows = (
        await db.execute(
            select(Screening.kategori_risiko, func.count(Screening.id_screening)).group_by(
                Screening.kategori_risiko
            )
        )
    ).all()
    dist_map = {row[0]: row[1] for row in dist_rows}

    # Daily trend for last 7 days
    today = datetime.now(timezone.utc).date()
    start_dt = datetime.combine(today - timedelta(days=6), datetime.min.time(), tzinfo=timezone.utc)
    recent_rows = (
        await db.execute(
            select(Screening.tanggal, Screening.kategori_risiko).where(
                Screening.tanggal >= start_dt
            )
        )
    ).all()

    buckets: dict[str, dict[str, int]] = defaultdict(
        lambda: {"total": 0, "rendah": 0, "sedang": 0, "tinggi": 0}
    )
    for dt, kat in recent_rows:
        key = dt.date().isoformat()
        buckets[key]["total"] += 1
        if kat == RiskCategory.RENDAH:
            buckets[key]["rendah"] += 1
        elif kat == RiskCategory.SEDANG:
            buckets[key]["sedang"] += 1
        elif kat == RiskCategory.TINGGI:
            buckets[key]["tinggi"] += 1

    daily_trend: List[DailyTrendPoint] = []
    for i in range(6, -1, -1):
        d_key = (today - timedelta(days=i)).isoformat()
        b = buckets[d_key]
        daily_trend.append(
            DailyTrendPoint(
                tanggal=d_key,
                total=b["total"],
                rendah=b["rendah"],
                sedang=b["sedang"],
                tinggi=b["tinggi"],
            )
        )

    active_model_obj = (
        await db.execute(
            select(AIModel)
            .where(AIModel.is_active.is_(True))
            .order_by(desc(AIModel.created_at))
            .limit(1)
        )
    ).scalar_one_or_none()

    active_model_resp = (
        AIModelResponse(
            id_model=active_model_obj.id_model,
            nama_model=active_model_obj.nama_model,
            versi=active_model_obj.versi,
            akurasi=float(active_model_obj.akurasi),
            model_file_path=active_model_obj.model_file_path,
            is_active=active_model_obj.is_active,
            uploaded_by=active_model_obj.uploaded_by,
            created_at=active_model_obj.created_at,
        )
        if active_model_obj
        else None
    )

    return AdminStatsResponse(
        total_users=total_users,
        active_users=active_users,
        total_screenings=total_screenings,
        average_risk_score=average_risk_score,
        risk_distribution=RiskDistribution(
            rendah=dist_map.get(RiskCategory.RENDAH, 0),
            sedang=dist_map.get(RiskCategory.SEDANG, 0),
            tinggi=dist_map.get(RiskCategory.TINGGI, 0),
        ),
        daily_trend=daily_trend,
        active_model=active_model_resp,
    )


@router.get("/users", response_model=List[UserResponse])
async def list_users(
    search: Optional[str] = Query(default=None),
    role: Optional[UserRole] = Query(default=None),
    is_active: Optional[bool] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    _admin: User = Depends(require_roles([UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
) -> List[UserResponse]:
    """Daftar dan filter seluruh pengguna (khusus ADMIN)."""
    stmt = select(User).order_by(desc(User.created_at)).offset(offset).limit(limit)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(or_(User.nama.ilike(term), User.email.ilike(term)))
    if role is not None:
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))

    rows = (await db.execute(stmt)).scalars().all()
    return [UserResponse.model_validate(u) for u in rows]


@router.post("/users", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user_by_admin(
    payload: AdminUserCreateRequest,
    _admin: User = Depends(require_roles([UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Tambah pengguna baru dari panel admin."""
    normalized_email = payload.email.lower().strip()
    exists = (
        await db.execute(select(User).where(User.email == normalized_email))
    ).scalar_one_or_none()
    if exists is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email sudah digunakan akun lain.",
        )

    user = User(
        nama=payload.nama.strip(),
        email=normalized_email,
        password=hash_password(payload.password),
        usia=payload.usia,
        jenis_kelamin=payload.jenis_kelamin,
        role=payload.role,
        is_active=payload.is_active,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return UserResponse.model_validate(user)


@router.patch("/users/{user_id}", response_model=UserResponse)
async def update_user_by_admin(
    user_id: int,
    payload: AdminUserUpdateRequest,
    admin: User = Depends(require_roles([UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Edit role, profil dasar, atau blokir/aktifkan akun pengguna (khusus ADMIN)."""
    user = (
        await db.execute(select(User).where(User.id_user == user_id))
    ).scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pengguna tidak ditemukan.",
        )

    if user.id_user == admin.id_user and payload.is_active is False:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin tidak dapat menonaktifkan akun sendiri.",
        )

    if payload.nama is not None:
        user.nama = payload.nama.strip()
    if payload.usia is not None:
        user.usia = payload.usia
    if payload.jenis_kelamin is not None:
        user.jenis_kelamin = payload.jenis_kelamin
    if payload.role is not None:
        user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active

    await db.commit()
    await db.refresh(user)
    return UserResponse.model_validate(user)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user_by_admin(
    user_id: int,
    admin: User = Depends(require_roles([UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Hapus akun pengguna (khusus ADMIN)."""
    if user_id == admin.id_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin tidak dapat menghapus akun sendiri.",
        )
    user = (
        await db.execute(select(User).where(User.id_user == user_id))
    ).scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pengguna tidak ditemukan.",
        )
    await db.delete(user)
    await db.commit()


@router.get("/models", response_model=List[AIModelResponse])
async def list_ai_models(
    _user: User = Depends(require_roles([UserRole.ADMIN, UserRole.DATA_SCIENTIST])),
    db: AsyncSession = Depends(get_db),
) -> List[AIModelResponse]:
    """Daftar seluruh versi model AI CNN yang terdaftar."""
    rows = (
        await db.execute(select(AIModel).order_by(desc(AIModel.created_at)))
    ).scalars().all()
    return [
        AIModelResponse(
            id_model=m.id_model,
            nama_model=m.nama_model,
            versi=m.versi,
            akurasi=float(m.akurasi),
            model_file_path=m.model_file_path,
            is_active=m.is_active,
            uploaded_by=m.uploaded_by,
            created_at=m.created_at,
        )
        for m in rows
    ]


@router.post("/models", response_model=AIModelResponse, status_code=status.HTTP_201_CREATED)
async def upload_ai_model(
    nama_model: str = Form(..., min_length=2, max_length=100),
    versi: str = Form(..., min_length=1, max_length=30),
    akurasi: float = Form(..., ge=0.0, le=100.0),
    set_active: bool = Form(True),
    model_file: UploadFile = File(..., description="File bobot model .onnx atau .pt"),
    current_user: User = Depends(require_roles([UserRole.DATA_SCIENTIST, UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
) -> AIModelResponse:
    """Upload bobot model AI baru (.onnx / .pt) dan opsional langsung diaktifkan."""
    ext = Path(model_file.filename or "").suffix.lower()
    if ext not in {".onnx", ".pt", ".npz"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format file model harus .onnx, .pt, atau .npz.",
        )

    existing_v = (
        await db.execute(select(AIModel).where(AIModel.versi == versi.strip()))
    ).scalar_one_or_none()
    if existing_v is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Versi model '{versi}' sudah terdaftar. Gunakan label versi baru.",
        )

    data = await model_file.read()
    if len(data) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File model kosong.",
        )

    safe_name = nama_model.strip().lower().replace(" ", "_")
    object_key = f"models/{versi.strip()}/{safe_name}{ext}"
    stored_path = storage_service.upload_bytes(
        bucket=settings.S3_BUCKET_MODELS,
        object_key=object_key,
        data=data,
        content_type="application/octet-stream",
    )

    # Save local copy for fast in-memory reload
    local_store = Path(settings.MODELS_STORE_DIR)
    local_store.mkdir(parents=True, exist_ok=True)
    local_model_path = local_store / f"{safe_name}_{versi.strip()}{ext}"
    local_model_path.write_bytes(data)

    if set_active:
        await db.execute(update(AIModel).values(is_active=False))

    ai_model = AIModel(
        nama_model=nama_model.strip(),
        versi=versi.strip(),
        akurasi=Decimal(f"{akurasi:.2f}"),
        model_file_path=stored_path,
        is_active=set_active,
        uploaded_by=current_user.id_user,
    )
    db.add(ai_model)
    await db.commit()
    await db.refresh(ai_model)

    if set_active:
        ai_engine.load_model(str(local_model_path), version=ai_model.versi)

    return AIModelResponse(
        id_model=ai_model.id_model,
        nama_model=ai_model.nama_model,
        versi=ai_model.versi,
        akurasi=float(ai_model.akurasi),
        model_file_path=ai_model.model_file_path,
        is_active=ai_model.is_active,
        uploaded_by=ai_model.uploaded_by,
        created_at=ai_model.created_at,
    )


@router.patch("/models/{model_id}/activate", response_model=AIModelResponse)
async def activate_ai_model(
    model_id: int,
    _user: User = Depends(require_roles([UserRole.DATA_SCIENTIST, UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
) -> AIModelResponse:
    """Aktifkan versi model AI tertentu dan muat ulang di memori."""
    model = (
        await db.execute(select(AIModel).where(AIModel.id_model == model_id))
    ).scalar_one_or_none()
    if model is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Model AI tidak ditemukan.",
        )

    await db.execute(update(AIModel).values(is_active=False))
    model.is_active = True
    await db.commit()
    await db.refresh(model)

    # Attempt to download and hot-reload model weights
    raw_weights = storage_service.download_bytes(
        settings.S3_BUCKET_MODELS, model.model_file_path
    )
    if raw_weights:
        ext = Path(model.model_file_path).suffix or ".onnx"
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tf:
            tf.write(raw_weights)
            tmp_path = tf.name
        ai_engine.load_model(tmp_path, version=model.versi)
    else:
        ai_engine.load_model(None, version=model.versi)

    return AIModelResponse(
        id_model=model.id_model,
        nama_model=model.nama_model,
        versi=model.versi,
        akurasi=float(model.akurasi),
        model_file_path=model.model_file_path,
        is_active=model.is_active,
        uploaded_by=model.uploaded_by,
        created_at=model.created_at,
    )


@router.post("/datasets", status_code=status.HTTP_201_CREATED)
async def upload_training_dataset(
    label: str = Form(..., description="Label kelas: tb_positive atau tb_negative"),
    notes: Optional[str] = Form(None),
    dataset_file: UploadFile = File(..., description="Arsip dataset audio (.zip, .wav, .csv)"),
    current_user: User = Depends(require_roles([UserRole.DATA_SCIENTIST, UserRole.ADMIN])),
) -> dict:
    """Upload dataset audio baru ke bucket privat MinIO/S3 untuk pelatihan ulang model."""
    allowed = {".zip", ".wav", ".m4a", ".csv", ".tar.gz"}
    filename = dataset_file.filename or "dataset.zip"
    ext = Path(filename).suffix.lower()
    if ext not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format dataset harus .zip, .wav, .m4a, atau .csv.",
        )

    data = await dataset_file.read()
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File dataset kosong.")

    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    object_key = f"datasets/{label.strip().lower()}/{ts}_{filename}"
    stored_path = storage_service.upload_bytes(
        bucket=settings.S3_BUCKET_MODELS,
        object_key=object_key,
        data=data,
        content_type=dataset_file.content_type or "application/octet-stream",
    )
    return {
        "message": "Dataset audio berhasil diunggah ke object storage.",
        "label": label,
        "notes": notes,
        "size_bytes": len(data),
        "storage_path": stored_path,
        "uploaded_by": current_user.email,
    }

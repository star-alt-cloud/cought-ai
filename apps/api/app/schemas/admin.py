from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import GenderType, UserRole


class AdminUserCreateRequest(BaseModel):
    nama: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=8, max_length=128)
    usia: int = Field(..., ge=0, le=120)
    jenis_kelamin: GenderType
    role: UserRole = UserRole.USER
    is_active: bool = True


class AdminUserUpdateRequest(BaseModel):
    nama: Optional[str] = Field(default=None, min_length=2, max_length=100)
    usia: Optional[int] = Field(default=None, ge=0, le=120)
    jenis_kelamin: Optional[GenderType] = None
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None


class AIModelResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_model: int
    nama_model: str
    versi: str
    akurasi: float
    model_file_path: str
    is_active: bool
    uploaded_by: Optional[int] = None
    created_at: datetime


class RiskDistribution(BaseModel):
    rendah: int
    sedang: int
    tinggi: int


class DailyTrendPoint(BaseModel):
    tanggal: str
    total: int
    rendah: int
    sedang: int
    tinggi: int


class AdminStatsResponse(BaseModel):
    total_users: int
    active_users: int
    total_screenings: int
    average_risk_score: float
    risk_distribution: RiskDistribution
    daily_trend: List[DailyTrendPoint]
    active_model: Optional[AIModelResponse] = None

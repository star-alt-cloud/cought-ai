from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import GenderType, UserRole


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_user: int
    nama: str
    email: EmailStr
    usia: int
    jenis_kelamin: GenderType
    role: UserRole
    is_active: bool
    created_at: datetime
    updated_at: datetime


class UserUpdateRequest(BaseModel):
    nama: Optional[str] = Field(default=None, min_length=2, max_length=100)
    usia: Optional[int] = Field(default=None, ge=0, le=120)
    jenis_kelamin: Optional[GenderType] = None


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)

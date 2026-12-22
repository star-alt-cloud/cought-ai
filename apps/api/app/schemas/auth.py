from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import GenderType
from app.schemas.user import UserResponse


class RegisterRequest(BaseModel):
    nama: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    usia: int = Field(..., ge=0, le=120)
    jenis_kelamin: GenderType


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(..., min_length=1)


class TokenResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse

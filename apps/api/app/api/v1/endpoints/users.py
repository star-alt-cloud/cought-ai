from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user, hash_password, verify_password
from app.db.session import get_db
from app.models.user import User
from app.schemas.user import PasswordChangeRequest, UserResponse, UserUpdateRequest

router = APIRouter(prefix="/users", tags=["Profil Pengguna"])


@router.get("/me", response_model=UserResponse)
async def get_my_profile(
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    """Melihat profil pengguna yang sedang login."""
    return UserResponse.model_validate(current_user)


@router.put("/me", response_model=UserResponse)
async def update_my_profile(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Memperbarui nama, usia, atau jenis kelamin pengguna login."""
    if payload.nama is not None:
        current_user.nama = payload.nama.strip()
    if payload.usia is not None:
        current_user.usia = payload.usia
    if payload.jenis_kelamin is not None:
        current_user.jenis_kelamin = payload.jenis_kelamin

    await db.commit()
    await db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.put("/me/password", status_code=status.HTTP_200_OK)
async def change_my_password(
    payload: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Mengganti kata sandi akun sendiri."""
    if not verify_password(payload.current_password, current_user.password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kata sandi saat ini tidak sesuai.",
        )

    current_user.password = hash_password(payload.new_password)
    await db.commit()
    return {"message": "Kata sandi berhasil diperbarui."}

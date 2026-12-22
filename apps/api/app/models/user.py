from datetime import datetime
from typing import TYPE_CHECKING, List

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    Index,
    SmallInteger,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.enums import GenderType, UserRole

if TYPE_CHECKING:
    from app.models.ai_model import AIModel
    from app.models.screening import Screening


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("usia >= 0 AND usia <= 120", name="ck_users_usia_range"),
        Index("idx_users_email", "email"),
    )

    id_user: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nama: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    password: Mapped[str] = mapped_column(String(255), nullable=False)
    usia: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    jenis_kelamin: Mapped[GenderType] = mapped_column(
        Enum(GenderType, name="gender_type", create_constraint=True),
        nullable=False,
    )
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role", create_constraint=True),
        nullable=False,
        default=UserRole.USER,
        server_default=UserRole.USER.value,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default="true",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    screenings: Mapped[List["Screening"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    uploaded_models: Mapped[List["AIModel"]] = relationship(
        back_populates="uploader",
    )

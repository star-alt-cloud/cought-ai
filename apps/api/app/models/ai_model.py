from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base

if TYPE_CHECKING:
    from app.models.cough_audio import CoughAudio
    from app.models.user import User


class AIModel(Base):
    __tablename__ = "ai_models"
    __table_args__ = (
        CheckConstraint(
            "akurasi >= 0 AND akurasi <= 100",
            name="ck_ai_models_akurasi_range",
        ),
    )

    id_model: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nama_model: Mapped[str] = mapped_column(String(100), nullable=False)
    versi: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    akurasi: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    model_file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="false",
    )
    uploaded_by: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id_user", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    uploader: Mapped[Optional["User"]] = relationship(back_populates="uploaded_models")
    cough_audios: Mapped[List["CoughAudio"]] = relationship(back_populates="ai_model")

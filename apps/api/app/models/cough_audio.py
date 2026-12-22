from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base

if TYPE_CHECKING:
    from app.models.ai_model import AIModel
    from app.models.screening import Screening


class CoughAudio(Base):
    __tablename__ = "cough_audios"

    id_audio: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    id_screening: Mapped[int] = mapped_column(
        ForeignKey("screenings.id_screening", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    id_model: Mapped[Optional[int]] = mapped_column(
        ForeignKey("ai_models.id_model", ondelete="SET NULL"),
        nullable=True,
    )
    file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    durasi: Mapped[Decimal] = mapped_column(Numeric(4, 2), nullable=False)
    format_audio: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    screening: Mapped["Screening"] = relationship(back_populates="cough_audio")
    ai_model: Mapped[Optional["AIModel"]] = relationship(back_populates="cough_audios")

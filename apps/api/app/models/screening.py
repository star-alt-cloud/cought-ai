from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING, Optional

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Numeric,
    Text,
    desc,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.enums import RiskCategory

if TYPE_CHECKING:
    from app.models.cough_audio import CoughAudio
    from app.models.risk_factor import RiskFactor
    from app.models.symptom import Symptom
    from app.models.user import User


class Screening(Base):
    __tablename__ = "screenings"
    __table_args__ = (
        CheckConstraint(
            "final_risk_score >= 0 AND final_risk_score <= 100",
            name="ck_screenings_final_risk_score_range",
        ),
        Index("idx_screenings_user_tanggal", "id_user", desc("tanggal")),
        Index("idx_screenings_kategori", "kategori_risiko"),
    )

    id_screening: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    id_user: Mapped[int] = mapped_column(
        ForeignKey("users.id_user", ondelete="CASCADE"),
        nullable=False,
    )
    tanggal: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    audio_probability: Mapped[Decimal] = mapped_column(Numeric(5, 4), nullable=False)
    symptom_score: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    risk_factor_score: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    final_risk_score: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    kategori_risiko: Mapped[RiskCategory] = mapped_column(
        Enum(RiskCategory, name="risk_category", create_constraint=True),
        nullable=False,
    )
    catatan_medis: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    user: Mapped["User"] = relationship(back_populates="screenings")
    symptom: Mapped[Optional["Symptom"]] = relationship(
        back_populates="screening",
        uselist=False,
        cascade="all, delete-orphan",
    )
    risk_factor: Mapped[Optional["RiskFactor"]] = relationship(
        back_populates="screening",
        uselist=False,
        cascade="all, delete-orphan",
    )
    cough_audio: Mapped[Optional["CoughAudio"]] = relationship(
        back_populates="screening",
        uselist=False,
        cascade="all, delete-orphan",
    )

from typing import TYPE_CHECKING, Optional

from sqlalchemy import Boolean, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base

if TYPE_CHECKING:
    from app.models.screening import Screening


class RiskFactor(Base):
    __tablename__ = "risk_factors"

    id_risk: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    id_screening: Mapped[int] = mapped_column(
        ForeignKey("screenings.id_screening", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    kontak_tbc: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    merokok: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    riwayat_tbc: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    faktor_lingkungan: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    screening: Mapped["Screening"] = relationship(back_populates="risk_factor")

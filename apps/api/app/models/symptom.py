from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base

if TYPE_CHECKING:
    from app.models.screening import Screening


class Symptom(Base):
    __tablename__ = "symptoms"

    id_symptom: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    id_screening: Mapped[int] = mapped_column(
        ForeignKey("screenings.id_screening", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    batuk_dahak: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    demam: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    keringat_malam: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    bb_turun: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )

    screening: Mapped["Screening"] = relationship(back_populates="symptom")

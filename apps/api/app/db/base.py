"""Import Base and all ORM models so Alembic autogenerate detects every table."""

from app.db.session import Base
from app.models.ai_model import AIModel
from app.models.cough_audio import CoughAudio
from app.models.risk_factor import RiskFactor
from app.models.screening import Screening
from app.models.symptom import Symptom
from app.models.user import User

__all__ = [
    "Base",
    "User",
    "AIModel",
    "Screening",
    "Symptom",
    "RiskFactor",
    "CoughAudio",
]

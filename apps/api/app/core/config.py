from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    APP_NAME: str = "TBCough AI API"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    # Database
    DATABASE_URL: str = (
        "postgresql+asyncpg://tbcough:tbcough_secret_change_me@localhost:5432/tbcough_ai"
    )
    DATABASE_SYNC_URL: str = (
        "postgresql://tbcough:tbcough_secret_change_me@localhost:5432/tbcough_ai"
    )

    # JWT & Security
    JWT_SECRET_KEY: str = "replace-with-a-strong-random-64-char-secret-key-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    BCRYPT_ROUNDS: int = 10

    # CORS
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:8080"

    # MinIO / S3-Compatible Storage
    S3_ENDPOINT_URL: str = "http://localhost:9000"
    S3_PUBLIC_ENDPOINT_URL: str = "http://localhost:9000"
    S3_ACCESS_KEY: str = "minioadmin"
    S3_SECRET_KEY: str = "minioadmin_change_me"
    S3_BUCKET_AUDIOS: str = "tbcough-audios"
    S3_BUCKET_MODELS: str = "tbcough-models"
    S3_REGION: str = "us-east-1"
    S3_USE_SSL: bool = False
    S3_PRESIGNED_EXPIRE_SECONDS: int = 900
    ALLOW_LOCAL_STORAGE_FALLBACK: bool = True
    LOCAL_STORAGE_DIR: str = "local_storage"

    # Audio Processing Constraints
    MAX_AUDIO_SIZE_MB: int = 5
    MIN_AUDIO_DURATION_SEC: float = 2.0
    MAX_AUDIO_DURATION_SEC: float = 5.0
    AUDIO_SAMPLE_RATE: int = 16000
    MIN_RMS_ENERGY: float = 0.002

    # AI Inference & Multimodal Scoring Weights
    MODEL_PATH: str = ""
    MODELS_STORE_DIR: str = "models_store"
    AUDIO_WEIGHT: float = 0.50
    SYMPTOM_WEIGHT: float = 0.30
    RISK_FACTOR_WEIGHT: float = 0.20

    # Seed Demo Data
    SEED_DEMO_DATA: bool = True

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def max_audio_size_bytes(self) -> int:
        return self.MAX_AUDIO_SIZE_MB * 1024 * 1024


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

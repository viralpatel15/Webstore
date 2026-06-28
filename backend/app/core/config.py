from pathlib import Path
from pydantic_settings import BaseSettings
from typing import List

# Repo root is 3 levels up from this file: backend/app/core/config.py
_REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    PROJECT_NAME: str = "Jacuzzi Store API"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Database
    DATABASE_URL: str

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # JWT
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # CORS — override via BACKEND_CORS_ORIGINS env var (comma-separated URLs)
    BACKEND_CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://localhost:8000"]

    @property
    def cors_origins(self) -> List[str]:
        return self.BACKEND_CORS_ORIGINS

    # File Storage — "local" or "minio"
    STORAGE_BACKEND: str = "local"
    LOCAL_UPLOAD_DIR: str = str(_REPO_ROOT / "uploads")
    LOCAL_UPLOAD_URL: str = "http://localhost:8000/uploads"

    # MinIO / S3 (only used when STORAGE_BACKEND=minio)
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_USER: str = "minioadmin"
    MINIO_PASSWORD: str = "minioadmin123"
    MINIO_BUCKET: str = "jacuzzi-media"
    USE_SSL: bool = False

    # Email
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    EMAIL_FROM: str = "noreply@jacuzzi.com"

    # Twilio
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_PHONE: str = ""
    TWILIO_WHATSAPP: str = ""

    # Google OAuth
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""

    # Security
    LOGIN_MAX_ATTEMPTS: int = 5
    LOGIN_LOCKOUT_MINUTES: int = 30
    SESSION_TIMEOUT_MINUTES: int = 480  # 8 hours

    model_config = {
        "env_file": ".env",
        "case_sensitive": True,
        "extra": "ignore",
    }

    def validate_secret_key(self) -> None:
        if len(self.SECRET_KEY) < 32:
            raise RuntimeError(
                f"SECRET_KEY is too short ({len(self.SECRET_KEY)} chars). "
                "Must be at least 32 characters for HS256 security."
            )


settings = Settings()
settings.validate_secret_key()

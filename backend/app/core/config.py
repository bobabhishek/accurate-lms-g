from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Accurate Academy LMS API"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"

    # Database: SQLite for temporary local development; PostgreSQL for production.
    database_url: str = f"sqlite:///{(BASE_DIR / 'data' / 'accurate_lms.db').as_posix()}"

    # Internal server-to-server assertion verification (Next.js -> FastAPI)
    internal_auth_secret: str = ""
    internal_auth_issuer: str = "accurate-lms-nextjs"
    internal_auth_audience: str = "accurate-lms-python-api"
    internal_auth_clock_skew_seconds: int = 30

    # CORS
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Logging
    log_level: str = "INFO"
    log_file: str = str(BASE_DIR / "logs" / "app.log")

    # Personal Notes constraints
    personal_note_max_length: int = 4000
    personal_notes_default_limit: int = 50
    personal_notes_max_limit: int = 100

    # Q&A constraints
    question_title_max_length: int = 200
    question_content_max_length: int = 4000
    question_reply_max_length: int = 4000
    questions_default_limit: int = 20
    questions_max_limit: int = 100

    @field_validator("database_url", mode="before")
    @classmethod
    def resolve_sqlite_relative_path(cls, value: str) -> str:
        if isinstance(value, str) and value.startswith("sqlite:///./"):
            rel = value.removeprefix("sqlite:///./")
            return f"sqlite:///{(BASE_DIR / rel).as_posix()}"
        return value

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

import json
from functools import lru_cache
from typing import Annotated

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    PROJECT_NAME: str = "Toptal AI Support Assistant"
    DATABASE_URL: str = "sqlite:///./support_assistant.db"

    # JWT Authentication
    JWT_SECRET_KEY: str = "screening-dev-jwt-secret-key-2026-super-secure-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours

    # Gemini & AI settings
    GEMINI_API_KEY: str | None = None
    GEMINI_MODEL: str = "gemini-3.5-flash"
    USE_MOCK_LLM: bool = False

    @property
    def gemini_api_key(self) -> str | None:
        raw = self.GEMINI_API_KEY
        if raw is None:
            return None
        cleaned = raw.strip()
        return cleaned or None

    @property
    def gemini_model(self) -> str:
        model = (self.GEMINI_MODEL or "").strip()
        return model or "gemini-3.5-flash"

    @property
    def use_mock_llm(self) -> bool:
        return bool(self.USE_MOCK_LLM)

    # Comma-separated or a JSON list. NoDecode keeps pydantic-settings from
    # JSON-decoding the comma form before the validator runs.
    CORS_ORIGINS: Annotated[list[str], NoDecode] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    # Guidelines upload limit (5 MB ceiling per plan)
    MAX_GUIDELINE_BYTES: int = 5 * 1024 * 1024

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def assemble_db_connection(cls, v: str) -> str:
        if isinstance(v, str) and v.startswith("postgres://"):
            return v.replace("postgres://", "postgresql://", 1)
        return v

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: str | list[str]) -> list[str]:
        if isinstance(v, str):
            text = v.strip()
            if text.startswith("["):
                parsed = json.loads(text)
                if isinstance(parsed, list):
                    return [str(item).strip() for item in parsed if str(item).strip()]
            return [item.strip() for item in text.split(",") if item.strip()]
        if isinstance(v, list):
            return v
        return [
            "http://localhost:3000",
            "http://localhost:5173",
            "http://127.0.0.1:3000",
            "http://127.0.0.1:5173",
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()

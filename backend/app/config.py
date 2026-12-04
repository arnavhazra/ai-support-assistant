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
    APP_ENV: str = "development"
    DATABASE_URL: str = "sqlite:///./support_assistant.db"

    # JWT Authentication
    JWT_SECRET_KEY: str = "screening-dev-jwt-secret-key-2026-super-secure-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours

    # Gemini is the default provider. OpenRouter is the same interface
    # with a different key, selected by LLM_PROVIDER=openrouter.
    GEMINI_API_KEY: str | None = None
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    USE_MOCK_LLM: bool = False
    LLM_PROVIDER: str = "gemini"
    OPENROUTER_API_KEY: str | None = None
    OPENROUTER_MODEL: str = "google/gemini-2.5-flash"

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
        return model or "gemini-3.5-flash-lite"

    @property
    def use_mock_llm(self) -> bool:
        return bool(self.USE_MOCK_LLM)

    @property
    def llm_provider(self) -> str:
        value = (self.LLM_PROVIDER or "gemini").strip().lower()
        if value in {"gemini", "openrouter", "mock"}:
            return value
        return "gemini"

    @property
    def openrouter_api_key(self) -> str | None:
        raw = self.OPENROUTER_API_KEY
        if raw is None:
            return None
        cleaned = raw.strip()
        return cleaned or None

    @property
    def openrouter_model(self) -> str:
        model = (self.OPENROUTER_MODEL or "").strip()
        return model or "google/gemini-2.5-flash"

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

    @field_validator("APP_ENV", mode="before")
    @classmethod
    def validate_app_env(cls, v: str) -> str:
        value = (v or "development").strip().lower()
        if value not in {"development", "test", "production"}:
            return "development"
        return value

    def validate_production_configuration(self) -> None:
        if self.APP_ENV == "production" and "screening-dev-jwt-secret" in self.JWT_SECRET_KEY:
            raise ValueError("JWT_SECRET_KEY must be replaced in production")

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
    settings = Settings()
    settings.validate_production_configuration()
    return settings

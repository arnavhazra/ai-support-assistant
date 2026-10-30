from typing import Literal

from pydantic import BaseModel

from app.config import Settings, get_settings
from app.llm.base import LLMProvider
from app.llm.gemini import GeminiProvider
from app.llm.openrouter import OpenRouterProvider


class ModelCatalogItem(BaseModel):
    id: str
    name: str
    provider: Literal["gemini", "openrouter"]
    description: str


CATALOG: list[ModelCatalogItem] = [
    ModelCatalogItem(
        id="gemini-3.5-flash-lite",
        name="Gemini 3.5 Flash-Lite",
        provider="gemini",
        description="Google's lightweight Flash model with high speed and structured outputs.",
    ),
    ModelCatalogItem(
        id="google/gemini-2.5-flash",
        name="Gemini 2.5 Flash (OpenRouter)",
        provider="openrouter",
        description="Gemini 2.5 Flash accessed via OpenRouter multi-model gateway.",
    ),
    ModelCatalogItem(
        id="meta-llama/llama-3.3-70b-instruct",
        name="Llama 3.3 70B (OpenRouter)",
        provider="openrouter",
        description="Meta's flagship open-weights 70B model via OpenRouter.",
    ),
]

CATALOG_BY_ID: dict[str, ModelCatalogItem] = {item.id: item for item in CATALOG}
SUPPORTED_MODEL_IDS: list[str] = [item.id for item in CATALOG]


class ModelInfo(BaseModel):
    id: str
    name: str
    provider: str
    description: str
    is_available: bool
    is_default: bool


def get_model_catalog(settings: Settings | None = None) -> list[ModelInfo]:
    """Return catalog models with availability and default flags."""
    if settings is None:
        settings = get_settings()

    default_id = (
        settings.openrouter_model
        if settings.llm_provider == "openrouter"
        else settings.gemini_model
    )
    # If the configured default isn't in our catalog, fall back to the first item
    if default_id not in CATALOG_BY_ID:
        default_id = CATALOG[0].id

    result: list[ModelInfo] = []
    for item in CATALOG:
        if settings.use_mock_llm:
            available = True
        elif item.provider == "gemini":
            available = bool(settings.gemini_api_key)
        else:
            available = bool(settings.openrouter_api_key)

        result.append(
            ModelInfo(
                id=item.id,
                name=item.name,
                provider=item.provider,
                description=item.description,
                is_available=available,
                is_default=(item.id == default_id),
            )
        )
    return result


def is_model_key_available(model_id: str, settings: Settings | None = None) -> bool:
    """Check if the API key for a catalog model is configured."""
    if settings is None:
        settings = get_settings()
    if settings.use_mock_llm:
        return True

    item = CATALOG_BY_ID.get(model_id)
    if not item:
        return False
    if item.provider == "gemini":
        return bool(settings.gemini_api_key)
    return bool(settings.openrouter_api_key)


def build_catalog_provider(model_id: str, settings: Settings | None = None) -> LLMProvider:
    """Build the concrete provider for a catalog model."""
    if settings is None:
        settings = get_settings()

    item = CATALOG_BY_ID.get(model_id)
    if not item:
        raise ValueError(f"Unknown model id: {model_id}")

    if item.provider == "gemini":
        return GeminiProvider(api_key=settings.gemini_api_key or "", model=item.id)
    return OpenRouterProvider(api_key=settings.openrouter_api_key or "", model=item.id)

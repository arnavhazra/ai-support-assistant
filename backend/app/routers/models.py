from fastapi import APIRouter, Depends

from app.config import get_settings
from app.deps import get_current_user
from app.llm.catalog import ModelInfo, get_model_catalog
from app.models import User

router = APIRouter()


@router.get("", response_model=list[ModelInfo])
def list_models(
    current_user: User = Depends(get_current_user),
) -> list[ModelInfo]:
    """List available LLM models in the catalog and their configuration status."""
    return get_model_catalog(get_settings())

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.deps import get_current_user, get_db, get_llm_provider, get_verified_company
from app.llm.base import LLMProvider
from app.llm.catalog import build_catalog_provider, is_model_key_available
from app.llm.mock import MockProvider
from app.models import Company, User
from app.schemas import ChatInteractionRead, ChatRequest
from app.services.assistant import create_chat_interaction

router = APIRouter()


@router.post("/{company_id}/chat", response_model=ChatInteractionRead)
def create_chat(
    company_id: int,
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    company: Company = Depends(get_verified_company),
    provider: LLMProvider = Depends(get_llm_provider),
) -> ChatInteractionRead:
    """Generate advice for one customer message and save the interaction."""
    settings = get_settings()

    # Mock mode has no key. Ignore a catalog id and answer with the mock.
    # A live provider still rejects a catalog id whose own key is missing.
    if payload.model and not isinstance(provider, MockProvider):
        if not is_model_key_available(payload.model, settings):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"API key for model '{payload.model}' is not configured.",
            )
        provider = build_catalog_provider(payload.model, settings)

    interaction = create_chat_interaction(
        db,
        company=company,
        user=current_user,
        customer_message=payload.customer_message,
        provider=provider,
    )
    return ChatInteractionRead.model_validate(interaction)

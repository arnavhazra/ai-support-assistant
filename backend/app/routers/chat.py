from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.deps import get_current_user, get_db, get_llm_provider, get_verified_company
from app.llm.base import LLMProvider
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
    interaction = create_chat_interaction(
        db,
        company=company,
        user=current_user,
        customer_message=payload.customer_message,
        provider=provider,
    )
    return ChatInteractionRead.model_validate(interaction)

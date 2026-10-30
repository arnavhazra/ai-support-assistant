from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.deps import get_current_user, get_db
from app.models import ChatInteraction, User
from app.schemas import ChatInteractionRead, InteractionPage

router = APIRouter()


@router.get("", response_model=InteractionPage)
def list_interactions(
    company_id: int | None = Query(default=None),
    q: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> InteractionPage:
    """List saved interactions, newest first, with optional company and text filters."""
    query = db.query(ChatInteraction).options(joinedload(ChatInteraction.guideline))
    if company_id is not None:
        query = query.filter(ChatInteraction.company_id == company_id)

    term = (q or "").strip()
    if term:
        pattern = f"%{term}%"
        query = query.filter(
            or_(
                ChatInteraction.customer_message.ilike(pattern),
                ChatInteraction.recommended_response.ilike(pattern),
                ChatInteraction.internal_guidance.ilike(pattern),
            )
        )

    total = query.count()
    rows = (
        query.order_by(ChatInteraction.created_at.desc(), ChatInteraction.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return InteractionPage(
        items=[ChatInteractionRead.model_validate(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{id}", response_model=ChatInteractionRead)
def get_interaction(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ChatInteractionRead:
    """Return one interaction, or 404 when it does not exist."""
    interaction = (
        db.query(ChatInteraction)
        .options(joinedload(ChatInteraction.guideline))
        .filter(ChatInteraction.id == id)
        .first()
    )
    if interaction is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interaction not found",
        )
    return ChatInteractionRead.model_validate(interaction)

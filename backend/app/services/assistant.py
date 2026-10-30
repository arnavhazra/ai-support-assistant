import time

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.llm.base import LLMProvider
from app.llm.prompts import render_system_instruction
from app.models import ChatInteraction, Company, Guideline, User


def create_chat_interaction(
    db: Session,
    *,
    company: Company,
    user: User,
    customer_message: str,
    provider: LLMProvider,
) -> ChatInteraction:
    """Advise from the latest guideline and store the interaction."""
    guideline = (
        db.query(Guideline)
        .filter(Guideline.company_id == company.id)
        .order_by(Guideline.version.desc())
        .first()
    )
    if guideline is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No guideline uploaded for this company. Upload guidelines first.",
        )

    system_instruction = render_system_instruction(guideline.content, company.name)
    started = time.perf_counter()
    reply = provider.generate_advice(system_instruction, customer_message)
    latency_ms = max(0, int((time.perf_counter() - started) * 1000))

    interaction = ChatInteraction(
        company_id=company.id,
        user_id=user.id,
        guideline_id=guideline.id,
        customer_message=customer_message,
        recommended_response=reply.recommended_response,
        internal_guidance=reply.internal_guidance,
        citations=list(reply.citations),
        requires_escalation=reply.needs_escalation,
        model_name=provider.model_name,
        latency_ms=latency_ms,
    )
    db.add(interaction)
    db.commit()
    db.refresh(interaction)
    return interaction

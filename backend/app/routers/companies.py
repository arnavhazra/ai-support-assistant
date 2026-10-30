
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.deps import get_current_user, get_db, get_verified_company
from app.models import ChatInteraction, Company, Guideline, User
from app.schemas import CompanyCreate, CompanyDetail, CompanyRead, GuidelineSummary

router = APIRouter()


def _build_company_read(db: Session, company: Company) -> CompanyRead:
    """Helper to assemble a CompanyRead schema with active guideline and conversation count."""
    active_guideline = (
        db.query(Guideline)
        .filter(Guideline.company_id == company.id)
        .order_by(Guideline.version.desc())
        .first()
    )
    conv_count = (
        db.query(func.count(ChatInteraction.id))
        .filter(ChatInteraction.company_id == company.id)
        .scalar()
    ) or 0

    active_summary = None
    if active_guideline:
        active_summary = GuidelineSummary.model_validate(active_guideline)

    return CompanyRead(
        id=company.id,
        name=company.name,
        description=company.description,
        created_at=company.created_at,
        active_guideline=active_summary,
        conversation_count=conv_count,
    )


@router.get("", response_model=list[CompanyRead])
def list_companies(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[CompanyRead]:
    """List all companies with active guideline summary and conversation count."""
    companies = db.query(Company).order_by(Company.name.asc()).all()
    return [_build_company_read(db, company) for company in companies]


@router.post("", response_model=CompanyRead, status_code=status.HTTP_201_CREATED)
def create_company(
    payload: CompanyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CompanyRead:
    """Create a new company with a unique name."""
    clean_name = payload.name.strip()
    existing = (
        db.query(Company)
        .filter(func.lower(Company.name) == clean_name.lower())
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"A company named '{clean_name}' already exists.",
        )

    company = Company(
        name=clean_name,
        description=payload.description.strip() if payload.description else None,
    )
    db.add(company)
    db.commit()
    db.refresh(company)

    return _build_company_read(db, company)


@router.get("/{id}", response_model=CompanyDetail)
def get_company_detail(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CompanyDetail:
    """Retrieve full company details including guideline history and conversation count."""
    company = get_verified_company(company_id=id, db=db, current_user=current_user)
    base_read = _build_company_read(db, company)

    all_guidelines = (
        db.query(Guideline)
        .filter(Guideline.company_id == company.id)
        .order_by(Guideline.version.desc())
        .all()
    )
    guideline_summaries = [
        GuidelineSummary.model_validate(g) for g in all_guidelines
    ]

    return CompanyDetail(
        id=base_read.id,
        name=base_read.name,
        description=base_read.description,
        created_at=base_read.created_at,
        active_guideline=base_read.active_guideline,
        conversation_count=base_read.conversation_count,
        guidelines=guideline_summaries,
    )

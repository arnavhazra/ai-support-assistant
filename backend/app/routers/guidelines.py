
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.deps import get_current_user, get_db, get_verified_company
from app.models import Guideline, User
from app.schemas import GuidelineRead
from app.services.guidelines import create_guideline_version

router = APIRouter()


def _handle_upload(
    company_id: int,
    file: UploadFile,
    db: Session,
    current_user: User,
) -> GuidelineRead:
    """Helper to process guideline file upload and version increment."""
    get_verified_company(company_id=company_id, db=db, current_user=current_user)

    filename = file.filename or "guideline.txt"
    try:
        file_bytes = file.file.read()
    except Exception:  # noqa: BLE001 — a bad upload stream becomes one client-facing error
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not read the uploaded file.",
        ) from None

    guideline = create_guideline_version(
        db=db,
        company_id=company_id,
        filename=filename,
        file_bytes=file_bytes,
        content_type=file.content_type,
        uploaded_by=current_user.id,
    )
    return GuidelineRead.model_validate(guideline)


@router.post(
    "/{id}/guidelines",
    response_model=GuidelineRead,
    status_code=status.HTTP_201_CREATED,
)
def upload_company_guidelines(
    id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> GuidelineRead:
    """Upload a new guideline version for a company (.txt, .md, .pdf up to 5MB)."""
    return _handle_upload(company_id=id, file=file, db=db, current_user=current_user)


@router.put(
    "/{id}/guideline",
    response_model=GuidelineRead,
    status_code=status.HTTP_200_OK,
)
def replace_company_guideline(
    id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> GuidelineRead:
    """Upload replacement guideline, atomically incrementing the company version."""
    return _handle_upload(company_id=id, file=file, db=db, current_user=current_user)


@router.get(
    "/{id}/guidelines",
    response_model=list[GuidelineRead],
)
def list_company_guidelines(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[GuidelineRead]:
    """List all guideline versions for the given company, newest first."""
    get_verified_company(company_id=id, db=db, current_user=current_user)
    guidelines = (
        db.query(Guideline)
        .filter(Guideline.company_id == id)
        .order_by(Guideline.version.desc())
        .all()
    )
    return [GuidelineRead.model_validate(g) for g in guidelines]

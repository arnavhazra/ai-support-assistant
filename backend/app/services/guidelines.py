import hashlib
import io
import os

import pypdf
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Guideline

settings = get_settings()

ALLOWED_EXTENSIONS = {".txt", ".md", ".pdf"}


def validate_and_extract_text(
    filename: str,
    file_bytes: bytes,
    content_type: str | None = None,
) -> tuple[str, str]:
    """
    Validate file extension and size (ceiling 5MB).
    Extract plain text from .txt, .md, or .pdf files.
    Returns (extracted_text, detected_content_type).
    """
    file_size = len(file_bytes)
    if file_size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if file_size > settings.MAX_GUIDELINE_BYTES:
        max_mb = settings.MAX_GUIDELINE_BYTES // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File size exceeds the {max_mb}MB limit ({file_size} bytes).",
        )

    _, ext = os.path.splitext(filename.lower())
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{ext}'. Allowed formats: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    if ext in {".txt", ".md"}:
        try:
            text = file_bytes.decode("utf-8")
        except UnicodeDecodeError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Text file must be valid UTF-8 text.",
            ) from None

        clean_text = text.strip()
        if not clean_text:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File contains no readable text.",
            )
        resolved_mime = "text/plain" if ext == ".txt" else "text/markdown"
        return clean_text, (content_type or resolved_mime)

    elif ext == ".pdf":
        try:
            reader = pypdf.PdfReader(io.BytesIO(file_bytes))
            if len(reader.pages) == 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="PDF contains no pages.",
                )

            extracted_pages = []
            for page in reader.pages:
                page_text = page.extract_text()
                if page_text and page_text.strip():
                    extracted_pages.append(page_text.strip())

            clean_text = "\n\n".join(extracted_pages).strip()
            if not clean_text:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="No readable text could be extracted from PDF.",
                )
            return clean_text, "application/pdf"
        except HTTPException:
            raise
        except Exception:  # noqa: BLE001 — pypdf raises several types for an unreadable PDF
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Could not read that PDF. Upload a text-based PDF.",
            ) from None

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unsupported file format.",
    )


def create_guideline_version(
    db: Session,
    company_id: int,
    filename: str,
    file_bytes: bytes,
    content_type: str | None = None,
    uploaded_by: int | None = None,
) -> Guideline:
    """
    Atomically validate, extract text, calculate SHA-256 hash,
    increment version for the company, and commit the Guideline.
    """
    clean_text, resolved_content_type = validate_and_extract_text(
        filename=filename,
        file_bytes=file_bytes,
        content_type=content_type,
    )
    sha256_hash = hashlib.sha256(file_bytes).hexdigest()

    max_version = (
        db.query(func.max(Guideline.version))
        .filter(Guideline.company_id == company_id)
        .scalar()
    ) or 0
    new_version = max_version + 1

    guideline = Guideline(
        company_id=company_id,
        version=new_version,
        filename=filename,
        content_type=resolved_content_type,
        content=clean_text,
        sha256_hash=sha256_hash,
        char_count=len(clean_text),
        uploaded_by=uploaded_by,
    )
    db.add(guideline)
    db.commit()
    db.refresh(guideline)
    return guideline


def get_active_guideline(db: Session, company_id: int) -> Guideline | None:
    """Retrieve the latest guideline version for a given company."""
    return (
        db.query(Guideline)
        .filter(Guideline.company_id == company_id)
        .order_by(Guideline.version.desc())
        .first()
    )

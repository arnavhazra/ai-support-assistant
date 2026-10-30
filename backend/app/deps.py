from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.llm.base import LLMProvider
from app.llm.gemini import GeminiProvider
from app.llm.mock import MockProvider
from app.llm.openrouter import OpenRouterProvider
from app.models import Company, User
from app.security import decode_access_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Extract and validate JWT Bearer token and retrieve the active User."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    payload = decode_access_token(token)
    if payload is None:
        raise credentials_exception

    sub: str | None = payload.get("sub")
    if sub is None:
        raise credentials_exception

    user: User | None = None
    if sub.isdigit():
        user = db.query(User).filter(User.id == int(sub)).first()
    if user is None:
        user = db.query(User).filter(User.email == sub.strip().lower()).first()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


def get_verified_company(
    company_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Company:
    """Retrieve company by ID or raise HTTP 404."""
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Company with ID {company_id} not found",
        )
    return company


def resolve_provider_kind() -> str:
    """gemini, openrouter, or mock. One place so health and chat agree."""
    settings = get_settings()
    if settings.use_mock_llm or settings.llm_provider == "mock":
        return "mock"
    if settings.llm_provider == "openrouter":
        return "openrouter" if settings.openrouter_api_key else "mock"
    if settings.gemini_api_key:
        return "gemini"
    if settings.openrouter_api_key:
        return "openrouter"
    return "mock"


def get_llm_provider() -> LLMProvider:
    """Pick the provider from settings. A missing key falls through to the mock."""
    settings = get_settings()
    kind = resolve_provider_kind()
    if kind == "gemini" and settings.gemini_api_key:
        return GeminiProvider(api_key=settings.gemini_api_key, model=settings.gemini_model)
    if kind == "openrouter" and settings.openrouter_api_key:
        return OpenRouterProvider(
            api_key=settings.openrouter_api_key,
            model=settings.openrouter_model,
        )
    return MockProvider()

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.config import get_settings
from app.deps import resolve_provider_kind
from app.llm.base import LLMProviderError
from app.routers.auth import router as auth_router
from app.routers.chat import router as chat_router
from app.routers.companies import router as companies_router
from app.routers.guidelines import router as guidelines_router
from app.routers.interactions import router as interactions_router
from app.routers.models import router as models_router

settings = get_settings()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Multi-company AI customer support assistant with guideline versioning and structured responses.",
    version="1.0.0",
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response

# CORS middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Router registrations
app.include_router(auth_router, prefix="/api/auth", tags=["auth"])
app.include_router(companies_router, prefix="/api/companies", tags=["companies"])
app.include_router(guidelines_router, prefix="/api/companies", tags=["guidelines"])
app.include_router(chat_router, prefix="/api/companies", tags=["chat"])
app.include_router(interactions_router, prefix="/api/interactions", tags=["interactions"])
app.include_router(models_router, prefix="/api/models", tags=["models"])


@app.exception_handler(LLMProviderError)
def llm_provider_error_handler(request: Request, exc: LLMProviderError) -> JSONResponse:
    """Map provider failures to 502/503. Never return the SDK message or API key."""
    code = (
        status.HTTP_503_SERVICE_UNAVAILABLE
        if exc.status_code == 503
        else status.HTTP_502_BAD_GATEWAY
    )
    return JSONResponse(
        status_code=code,
        content={"detail": "AI provider unavailable, try again"},
    )


@app.get("/health", tags=["health"])
def health_check():
    """Status, configured model, and which provider chat will call."""
    provider = resolve_provider_kind()
    return {
        "status": "healthy",
        "project": settings.PROJECT_NAME,
        "gemini_model": settings.gemini_model,
        "use_mock_llm": settings.USE_MOCK_LLM,
        "mock_mode": provider == "mock",
        "provider": provider,
    }

@app.get("/healthz", tags=["health"])
def healthz():
    return health_check()


@app.get("/readyz", tags=["health"])
def readyz():
    from sqlalchemy import text

    from app.db import SessionLocal

    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return JSONResponse(status_code=503, content={"status": "not_ready", "database": "unavailable"})
    return {"status": "ready", "database": "available"}


from datetime import UTC, datetime
from typing import Any

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_serializer,
    field_validator,
    model_validator,
)

from app.llm.catalog import SUPPORTED_MODEL_IDS


class OrmRead(BaseModel):
    """ORM rows. Naive timestamps from SQLite are UTC and are sent with an offset."""

    model_config = ConfigDict(from_attributes=True)

    @field_serializer("created_at", check_fields=False)
    def serialize_created_at(self, value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)


# =====================
# Auth & User Schemas
# =====================

class UserBase(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)


class UserCreate(UserBase):
    password: str = Field(..., min_length=6)


class UserRead(OrmRead, UserBase):
    id: int
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class TokenPayload(BaseModel):
    sub: str | None = None
    exp: int | None = None


class LoginRequest(BaseModel):
    email: str
    password: str


# =====================
# Guideline Schemas
# =====================

class GuidelineSummary(OrmRead):
    id: int
    version: int
    filename: str
    content_type: str
    char_count: int
    created_at: datetime


class GuidelineRead(OrmRead):
    id: int
    company_id: int
    version: int
    filename: str
    content_type: str
    content: str
    sha256_hash: str
    char_count: int
    uploaded_by: int | None = None
    created_at: datetime


# =====================
# Company Schemas
# =====================

class CompanyBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None


class CompanyCreate(CompanyBase):
    pass


class CompanyRead(OrmRead, CompanyBase):
    id: int
    created_at: datetime
    active_guideline: GuidelineSummary | None = None
    conversation_count: int = 0


class CompanyDetail(CompanyRead):
    guidelines: list[GuidelineSummary] = []


# =====================
# Chat & Interaction Schemas
# =====================

class ChatRequest(BaseModel):
    customer_message: str = Field(..., min_length=1)
    model: str | None = None

    @field_validator("model")
    @classmethod
    def validate_model(cls, v: str | None) -> str | None:
        if v is not None:
            clean = v.strip()
            if not clean:
                return None
            if clean not in SUPPORTED_MODEL_IDS:
                raise ValueError(
                    f"Unsupported model '{clean}'. Supported models: {', '.join(SUPPORTED_MODEL_IDS)}"
                )
            return clean
        return None


class ChatInteractionRead(OrmRead):
    id: int
    company_id: int
    user_id: int | None = None
    guideline_id: int | None = None
    customer_message: str
    recommended_response: str
    internal_guidance: str
    citations: list[Any] = Field(default_factory=list)
    requires_escalation: bool
    needs_escalation: bool | None = None
    model_name: str
    latency_ms: int
    guideline_version: int | None = None
    guideline_filename: str | None = None
    created_at: datetime

    @model_validator(mode="after")
    def fill_needs_escalation(self) -> "ChatInteractionRead":
        if self.needs_escalation is None:
            self.needs_escalation = self.requires_escalation
        return self


class InteractionPage(BaseModel):
    items: list[ChatInteractionRead]
    total: int
    page: int
    page_size: int

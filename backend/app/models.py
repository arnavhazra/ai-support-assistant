from datetime import UTC, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import relationship

from app.db import Base


def utc_now():
    return datetime.now(UTC)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, server_default=func.now(), nullable=False)

    # Relationships
    chat_interactions = relationship("ChatInteraction", back_populates="user")


class Company(Base):
    __tablename__ = "companies"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, server_default=func.now(), nullable=False)

    # Relationships
    guidelines = relationship(
        "Guideline",
        back_populates="company",
        cascade="all, delete-orphan",
        order_by="desc(Guideline.version)",
    )
    chat_interactions = relationship(
        "ChatInteraction",
        back_populates="company",
        cascade="all, delete-orphan",
    )


class Guideline(Base):
    __tablename__ = "guidelines"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(
        Integer,
        ForeignKey("companies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    version = Column(Integer, nullable=False)
    filename = Column(String(255), nullable=False)
    content_type = Column(String(100), nullable=False)
    content = Column(Text, nullable=False)
    sha256_hash = Column(String(64), nullable=False)
    char_count = Column(Integer, nullable=False)
    uploaded_by = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_at = Column(DateTime(timezone=True), default=utc_now, server_default=func.now(), nullable=False)

    # Relationships
    company = relationship("Company", back_populates="guidelines")
    chat_interactions = relationship("ChatInteraction", back_populates="guideline")

    __table_args__ = (
        UniqueConstraint("company_id", "version", name="uq_company_guideline_version"),
    )


class ChatInteraction(Base):
    __tablename__ = "chat_interactions"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(
        Integer,
        ForeignKey("companies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    guideline_id = Column(
        Integer,
        ForeignKey("guidelines.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    customer_message = Column(Text, nullable=False)
    recommended_response = Column(Text, nullable=False)
    internal_guidance = Column(Text, nullable=False)
    citations = Column(JSON, nullable=False, default=list)
    requires_escalation = Column(Boolean, nullable=False, default=False)
    model_name = Column(String(100), nullable=False)
    latency_ms = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, server_default=func.now(), nullable=False)

    # Relationships
    company = relationship("Company", back_populates="chat_interactions")
    user = relationship("User", back_populates="chat_interactions")
    guideline = relationship("Guideline", back_populates="chat_interactions")

    @property
    def needs_escalation(self) -> bool:
        return self.requires_escalation

    @needs_escalation.setter
    def needs_escalation(self, value: bool) -> None:
        self.requires_escalation = value

    @property
    def guideline_version(self) -> int | None:
        guideline = self.guideline
        return guideline.version if guideline is not None else None

    @property
    def guideline_filename(self) -> str | None:
        guideline = self.guideline
        return guideline.filename if guideline is not None else None

    __table_args__ = (
        Index("ix_chat_interactions_company_created", "company_id", "created_at"),
    )

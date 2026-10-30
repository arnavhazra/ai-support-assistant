from typing import Protocol

from pydantic import BaseModel, Field


class AssistantReply(BaseModel):
    """Structured advice returned by every LLM provider."""

    recommended_response: str
    internal_guidance: str
    citations: list[str] = Field(default_factory=list)
    needs_escalation: bool = False


class LLMProviderError(Exception):
    """SDK or network failure. The API maps this to 502 or 503.

    The message is always a fixed safe string. Do not put provider
    payloads or the API key on this exception.
    """

    def __init__(self, status_code: int = 502) -> None:
        self.status_code = 503 if status_code == 503 else 502
        super().__init__("AI provider unavailable, try again")


class LLMProvider(Protocol):
    """Synchronous provider. FastAPI runs def routes in a thread pool."""

    model_name: str

    def generate_advice(
        self,
        system_instruction: str,
        customer_message: str,
    ) -> AssistantReply:
        """Return structured advice for one customer message."""
        ...

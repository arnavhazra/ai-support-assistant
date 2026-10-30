import httpx
from pydantic import ValidationError

from app.llm.base import AssistantReply, LLMProviderError
from app.llm.prompts import wrap_customer_message

_URL = "https://openrouter.ai/api/v1/chat/completions"


def parse_reply_text(text: str) -> AssistantReply:
    """Validate a JSON object, including one wrapped in a markdown fence."""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    try:
        return AssistantReply.model_validate_json(cleaned)
    except (ValidationError, ValueError):
        raise LLMProviderError(status_code=502) from None


class OpenRouterProvider:
    """OpenAI-compatible chat call. The key is sent only on the request."""

    def __init__(self, api_key: str, model: str) -> None:
        if not api_key or not api_key.strip():
            raise LLMProviderError(status_code=503)
        cleaned_model = (model or "").strip()
        if not cleaned_model:
            raise LLMProviderError(status_code=503)
        self.model_name = cleaned_model
        self._api_key = api_key.strip()

    def __repr__(self) -> str:
        return f"OpenRouterProvider(model_name={self.model_name!r})"

    def generate_advice(
        self,
        system_instruction: str,
        customer_message: str,
    ) -> AssistantReply:
        schema = AssistantReply.model_json_schema()
        schema.pop("title", None)
        body = {
            "model": self.model_name,
            "temperature": 0.2,
            "messages": [
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": wrap_customer_message(customer_message)},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": "AssistantReply",
                    "strict": True,
                    "schema": schema,
                },
            },
        }
        try:
            response = httpx.post(
                _URL,
                headers={
                    "Authorization": f"Bearer {self._api_key}",
                    "Content-Type": "application/json",
                },
                json=body,
                timeout=60.0,
            )
        except (httpx.TimeoutException, httpx.TransportError):
            raise LLMProviderError(status_code=503) from None

        if response.status_code in (408, 429) or response.status_code >= 500:
            raise LLMProviderError(status_code=503)
        if response.status_code >= 400:
            raise LLMProviderError(status_code=502)
        try:
            payload = response.json()
            content = payload["choices"][0]["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError):
            raise LLMProviderError(status_code=502) from None
        if not isinstance(content, str) or not content.strip():
            raise LLMProviderError(status_code=502)
        return parse_reply_text(content)

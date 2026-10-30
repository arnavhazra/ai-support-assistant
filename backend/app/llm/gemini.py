import httpx
from google import genai
from google.genai import errors, types
from pydantic import ValidationError

from app.llm.base import AssistantReply, LLMProviderError
from app.llm.prompts import wrap_customer_message


def _map_sdk_error(exc: BaseException) -> LLMProviderError:
    """Map SDK and network failures to 502 or 503 without leaking details."""
    if isinstance(exc, errors.ServerError):
        return LLMProviderError(status_code=503)
    if isinstance(exc, errors.APIError):
        code = exc.code or 0
        if code >= 500 or code in (408, 429):
            return LLMProviderError(status_code=503)
        return LLMProviderError(status_code=502)
    if isinstance(
        exc,
        (httpx.TimeoutException, httpx.TransportError, TimeoutError, ConnectionError),
    ):
        return LLMProviderError(status_code=503)
    return LLMProviderError(status_code=502)


def reply_from_response(response: object) -> AssistantReply:
    """Prefer the SDK's parsed object, otherwise validate the JSON text."""
    parsed = getattr(response, "parsed", None)
    if isinstance(parsed, AssistantReply):
        return parsed
    if parsed is not None:
        try:
            data = parsed.model_dump() if hasattr(parsed, "model_dump") else parsed
            return AssistantReply.model_validate(data)
        except ValidationError:
            raise LLMProviderError(status_code=502) from None

    text = getattr(response, "text", None)
    if not isinstance(text, str) or not text.strip():
        raise LLMProviderError(status_code=502)
    try:
        return AssistantReply.model_validate_json(text)
    except (ValidationError, ValueError):
        raise LLMProviderError(status_code=502) from None


class GeminiProvider:
    """Synchronous Gemini client. The API key stays on the SDK client only."""

    def __init__(self, api_key: str, model: str) -> None:
        if not api_key or not api_key.strip():
            raise LLMProviderError(status_code=503)
        cleaned_model = (model or "").strip()
        if not cleaned_model:
            raise LLMProviderError(status_code=503)
        self.model_name = cleaned_model
        self._client = genai.Client(api_key=api_key)

    def __repr__(self) -> str:
        return f"GeminiProvider(model_name={self.model_name!r})"

    def generate_advice(
        self,
        system_instruction: str,
        customer_message: str,
    ) -> AssistantReply:
        try:
            response = self._client.models.generate_content(
                model=self.model_name,
                contents=wrap_customer_message(customer_message),
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.2,
                    response_mime_type="application/json",
                    response_schema=AssistantReply,
                ),
            )
            return reply_from_response(response)
        except LLMProviderError:
            raise
        except Exception as exc:  # noqa: BLE001 — every provider failure becomes a safe 502/503
            # from None so a provider message that contains the key is not chained.
            raise _map_sdk_error(exc) from None

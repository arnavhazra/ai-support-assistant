from app.llm.base import AssistantReply
from app.llm.prompts import guideline_opening_line

_PREFIX_LEN = 80


class MockProvider:
    """Deterministic provider for tests and for runs without an API key."""

    model_name = "mock"

    def generate_advice(
        self,
        system_instruction: str,
        customer_message: str,
    ) -> AssistantReply:
        prefix = customer_message[:_PREFIX_LEN]
        opening = guideline_opening_line(system_instruction)
        folded = customer_message.casefold()
        if "escalate" in folded or "legal" in folded:
            return AssistantReply(
                recommended_response=f"I'm escalating this for you: {prefix}",
                internal_guidance=(
                    "Demo provider mode. This needs a human specialist. Do not invent a policy. "
                    f"Guideline begins: {opening}"
                ),
                citations=[opening],
                needs_escalation=True,
            )
        return AssistantReply(
            recommended_response=f"Thanks for your message: {prefix}",
            internal_guidance=(
                "Demo provider mode. Answer from the active guideline. "
                f"It begins: {opening}. Customer said: {prefix}"
            ),
            citations=[opening],
            needs_escalation=False,
        )

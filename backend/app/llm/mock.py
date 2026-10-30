from app.llm.base import AssistantReply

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
        folded = customer_message.casefold()
        if "escalate" in folded or "legal" in folded:
            return AssistantReply(
                recommended_response=f"I'm escalating this for you: {prefix}",
                internal_guidance=(
                    "This needs a human specialist. Do not invent a policy."
                ),
                citations=["Escalation policy"],
                needs_escalation=True,
            )
        return AssistantReply(
            recommended_response=f"Thanks for your message: {prefix}",
            internal_guidance=(
                f"Answer from the active guideline. Customer said: {prefix}"
            ),
            citations=["Active guideline"],
            needs_escalation=False,
        )

# ADR 0001: Validate structured replies before persistence

## Decision

The provider must return a Pydantic-validated `AssistantReply` before an interaction row is saved.

## Consequences

Malformed model output cannot masquerade as a completed support interaction. Streaming partial tokens is deferred because the saved record requires the complete structured object.

## Alternatives rejected

Free-text provider output was rejected because citation, escalation, and customer-facing text would become inseparable.

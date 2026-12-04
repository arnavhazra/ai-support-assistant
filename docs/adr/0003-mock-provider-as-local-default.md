# ADR 0003: Use a deterministic mock when no provider key exists

## Decision

An empty provider key selects the local mock provider, while `USE_MOCK_LLM=true` can force the mock even when a key exists.

## Consequences

Local setup and tests do not require secrets. Saved model metadata makes clear when the mock produced an interaction, but the mock cannot prove live provider quality.

## Alternatives rejected

A credential-required local path was rejected because it makes basic evaluation depend on external accounts and encourages developers to paste keys into insecure locations.

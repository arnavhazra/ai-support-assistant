# ADR 0002: Start with full-guideline context

## Decision

The full active guideline is included in the prompt rather than introducing embeddings and retrieval for small guideline documents.

## Consequences

Citations refer to the same text the model received and the system stays inspectable. Very large guidelines will eventually require retrieval, token budgeting, and evaluation against mis-retrieval.

## Alternatives rejected

Premature vector retrieval was rejected because it adds a second correctness boundary before the baseline policy path is well tested.

# Architecture

The support assistant separates authentication, company-scoped guideline management, provider selection, structured reply generation, and interaction history.

```mermaid
flowchart LR
  agent[Support agent browser] --> spa[React SPA]
  spa --> auth[Bearer token authentication]
  spa --> api[FastAPI routers]
  api --> companies[Company-scoped guideline service]
  api --> assistant[Assistant service]
  companies --> db[(PostgreSQL or SQLite)]
  assistant --> prompt[Guideline-grounded prompt]
  prompt --> provider[LLM provider boundary]
  provider --> gemini[Gemini or OpenRouter]
  provider --> mock[Deterministic mock]
  assistant --> interactions[Saved interaction history]
  interactions --> db
```

## Boundaries

- `backend/app/routers/` is thin transport code.
- `backend/app/services/` owns guideline ingestion, versioning, prompt execution, validation, and persistence.
- `backend/app/llm/` isolates provider implementations from the mock path.
- `frontend/` renders the operator console and stores the bearer token client-side, a tradeoff documented in the README.

## Failure handling

Provider failures map to 502/503 without exposing SDK messages or credentials. Missing companies and missing active guidelines return explicit 404/409 responses. Empty provider keys select the deterministic mock provider rather than failing local evaluation.

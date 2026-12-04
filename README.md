# Toptal AI Support Assistant

A small support console for agents who answer customers at more than one company. Each company has versioned guidelines. The agent pastes a customer message, and the API returns a structured reply: text the agent can send, private guidance, citations from the guideline, and an escalation flag. FastAPI and PostgreSQL sit behind a React app. Gemini is the default model. If no API key is configured, a deterministic mock answers instead, so the app still runs.

![Support console](docs/assets/hero.png)

## Run with Docker

From the repo root:

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). The API is on [http://localhost:8000](http://localhost:8000), and `GET /health` does not require a token.

Demo login, seeded on startup:

- Email: `agent@screening.test`
- Password: `ScreeningPass2026!`

Seed loads two companies, Bookshop and VPN SaaS, from `bookshop_support_guidelines.txt` and `vpn_support_guidelines.txt` at the repo root. Those files stay at the root because `backend/app/seed.py` reads them from there. The backend image copies the same files so seed still finds them in the container.

Postgres uses the demo account `postgres` / `postgres` and the database `support_assistant`. Those values match `.env.example`. Compose sets `DATABASE_URL` inside the backend container to the hostname `database`. The published port `5432` is for a host-side API.

`GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`. `LLM_PROVIDER` is `gemini`, `openrouter`, or `mock`. Copy `.env.example` to a gitignored `.env` at the repo root and set `GEMINI_API_KEY` or `OPENROUTER_API_KEY`. Compose reads those names from the root `.env` or the shell. An empty key for the selected provider selects `MockProvider` even when `USE_MOCK_LLM` is `false`. In that mode a chat still answers, and a requested model id is ignored. Set `USE_MOCK_LLM=true` to force the mock while a key is present. Do not commit a real key.

The static HTML that shipped with the task is in `docs/ui-boilerplate/`. The running UI is the React app.

`docker compose` is Compose V2. This machine's plugin may be installed as the `docker-compose` binary. Both read `docker-compose.yml`.

## Local development

The API runs on SQLite when `DATABASE_URL` is unset. The default is `sqlite:///./support_assistant.db` under `backend/`. Alembic uses batch mode for SQLite, and the tests use an in-memory SQLite database. Postgres is what Compose runs.

Backend, from `backend/`:

```bash
uv sync
uv run alembic upgrade head
uv run python seed.py
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Copy `backend/.env.example` to `backend/.env` when you run uvicorn on the host. Set `GEMINI_API_KEY` or `OPENROUTER_API_KEY` there, or leave both empty to stay on the mock. Compose does not read `backend/.env`. It reads the root `.env`.

To point the host API at Compose Postgres, start only the database and set:

```bash
DATABASE_URL=postgresql+psycopg2://postgres:postgres@localhost:5432/support_assistant
```

Frontend, from `frontend/`:

```bash
pnpm install
pnpm dev
```

Vite serves [http://localhost:5173](http://localhost:5173) and proxies `/api` and `/health` to `http://localhost:8000`. Override the proxy target with `VITE_API_BASE_URL` if the API is elsewhere. The SPA calls relative `/api` URLs. In Docker, nginx on port 80 proxies `/api` to `http://backend:8000`, so the same client works in both places.

## Architecture

```mermaid
flowchart LR
  UI["React SPA, Bearer token"] --> API["FastAPI routers"]
  API --> Deps["deps.py: current user, company, llm"]
  API --> Svc["services: guidelines, assistant"]
  Svc --> DB[(PostgreSQL or SQLite)]
  Svc --> LLM["LLMProvider"]
  LLM --> Gemini["GeminiProvider"]
  LLM --> Mock["MockProvider"]
```

A chat request authenticates the token, loads the company or returns 404, loads the guideline with the highest version or returns 409, builds the prompt, calls the provider, validates `AssistantReply`, and saves a `ChatInteraction` with the guideline id, model name, and latency.

Routers stay thin. `services/guidelines.py` checks type and the 5 MB limit, reads `.txt` and `.md` as UTF-8, reads `.pdf` with `pypdf`, hashes the bytes, and assigns the next version. `services/assistant.py` owns the prompt, the provider call, and the insert. `deps.py` owns the current user, company lookup, and provider choice. Company queries filter on `company_id`. "Active guideline" is `ORDER BY version DESC` plus the first row, in company reads and in the chat service. There is no `is_active` flag.

## Decisions and trade-offs

### Long context, with retrieval as a later step

The system instruction includes the full guideline text. The sample guidelines are a few pages, so they fit in the context window, and citations can quote the same text the model just read. Chunking, embeddings, and a vector index would be extra machinery for a corpus this size, and they would add places to mis-retrieve a policy. The cost shows up when a guideline grows past the window or when token cost matters. That is the moment for `pgvector`, listed under next steps. Until then, one prompt is the whole policy path, and it is easy to open `llm/prompts.py` and read it aloud.

### Sync routes and a sync session

Every route, including login, is a plain `def` with a synchronous SQLAlchemy `Session`. FastAPI runs `def` routes in a thread pool, so the blocking database call and the synchronous `google-genai` client in `GeminiProvider.generate_advice` stay off the event loop. Login takes the OAuth2 password form (`username` is the email, `password` is the password). Putting a sync session inside an `async def` route would block the event loop, which is the bug this layout is built to avoid.

### One JSON object, then a saved row

The provider must return `AssistantReply`: `recommended_response`, `internal_guidance`, `citations`, and `needs_escalation`. Gemini is called with `response_mime_type` `application/json` and `response_schema` set to that model. Pydantic validates the object, and only then does `create_chat_interaction` commit the row, including latency. A token stream and a schema-constrained object complete at different times, so the row would have to wait for the stream anyway. The UI shows a loading skeleton during that wait. A later streaming pass can render `recommended_response` after the structured fields are already stored.

### MockProvider when there is no key

`resolve_provider_kind` in `deps.py` returns `mock` when `USE_MOCK_LLM` is true, when `LLM_PROVIDER` is `mock`, or when the selected provider has no key. Otherwise `gemini` is the default, and `openrouter` is the same `LLMProvider` with a different client. If `LLM_PROVIDER` is `gemini` and that key is empty, an OpenRouter key is used before falling through to the mock. The mock echoes a short prefix of the customer message, cites the first line of the guideline in the prompt, and escalates when the text contains "escalate" or "legal". A `model` id sent while the process is on the mock is ignored, and the saved `model_name` is `mock`. A live provider returns 400 when the requested catalog model's key is missing. Tests override `get_llm_provider` and use in-memory SQLite, so pytest needs neither a key nor Postgres. `GET /health` reports `provider` and `mock_mode`. The navbar badge follows `provider`. Put a key in the environment and leave the flag false to call a real model.

### Bearer token in localStorage

The SPA stores the JWT in `localStorage` under `toptal_auth_token` and sends `Authorization: Bearer` from `frontend/src/api/client.ts`. A 401 clears the token and sends the browser to `/login`. Any script on the origin can read `localStorage`, so a cross-site scripting bug would expose the token. An `httpOnly` cookie would keep the token out of JavaScript, and it would need CSRF protection plus matching cookie settings on the Vite proxy and on nginx. For this screening app the token is visible in one client file and easy to change live. The cookie is the production follow-up, once that origin story is fixed.

### Company scoping, with membership as a later step

List and detail queries for guidelines and chats are filtered by `company_id`. `get_verified_company` loads that company or returns 404, and any authenticated user can open any company. There is no membership table and no role check. The brief asks for data separated by company, and the current tenancy is that scoping. The next step is an association table and a membership check inside `get_verified_company`.

### Model id from the environment

`GEMINI_MODEL` defaults to `gemini-3.5-flash-lite` in `app/config.py` and in Compose. Flash-Lite is the default because a structured reply was verified on it and the free tier allows about 500 requests a day. `gemini-3.6-flash` is the fuller Flash model: set `GEMINI_MODEL` to that id when you want it. Full Flash on the free tier is about 20 requests a day, and during setup the 3.6 endpoint also returned a temporary high-demand 503. `gemini-3.5-flash` is deprecated and Google serves those requests as 3.6 Flash. `GeminiProvider` passes `settings.gemini_model` into `generate_content`. Changing model is an environment change and a process restart. `LLM_PROVIDER=openrouter` calls `OpenRouterProvider` in `llm/openrouter.py` with `OPENROUTER_MODEL` (default `google/gemini-2.5-flash`) and the same `AssistantReply` schema. That path was verified with a grounded Bookshop answer, and it is the switch when Gemini is unavailable. If an id is retired, change the environment variable and leave the call site alone.

## API

Every route below requires `Authorization: Bearer`, except `GET /health`.

| Method | Path | Role |
| --- | --- | --- |
| `GET` | `/health` | Status, project name, `gemini_model`, `use_mock_llm`, `mock_mode`, and `provider` |
| `POST` | `/api/auth/login` | OAuth2 form: `username` (email) and `password`. Returns a HS256 JWT |
| `GET` | `/api/auth/me` | Current user |
| `GET` | `/api/models` | List available catalog models and configuration status |
| `GET` | `/api/companies` | Companies, each with the highest guideline version and filename |
| `POST` | `/api/companies` | Create `{ "name", "description"? }` |
| `GET` | `/api/companies/{id}` | Company plus guideline summaries |
| `POST` | `/api/companies/{id}/guidelines` | Multipart upload. Creates the next version. `.txt`, `.md`, `.pdf`, 5 MB |
| `PUT` | `/api/companies/{id}/guideline` | Same upload path. This is how replace works |
| `GET` | `/api/companies/{id}/guidelines` | Version history, newest first |
| `POST` | `/api/companies/{id}/chat` | Body `{ "customer_message", "model"? }`. Returns the saved interaction |
| `GET` | `/api/interactions` | `company_id`, `q`, `page`, `page_size`. Case-insensitive search, newest first |
| `GET` | `/api/interactions/{id}` | Full interaction |

Chat with no guideline returns 409. The optional `model` field must be an ID from `backend/app/llm/catalog.py` (`gemini-3.5-flash-lite`, `google/gemini-2.5-flash`, `meta-llama/llama-3.3-70b-instruct`); omitted means the process default. On the mock that id is ignored. With a live provider, a catalog id whose key is missing returns 400. A Gemini outage or a bad model payload returns 502 or 503 with the detail `AI provider unavailable, try again`. The handler does not return the SDK message.

The React routes are `/login`, `/chat`, `/companies`, `/companies/new`, and `/history`. History detail opens in a modal.

## Tests and CI

From `backend/`:

```bash
uv run ruff check
uv run pytest
```

GitLab CI (`.gitlab-ci.yml`) runs `ruff check` and that suite on Python 3.13, then `pnpm install --frozen-lockfile` and `pnpm build` for the frontend. Ruff is a dev dependency, so the API image still installs with `uv sync --frozen --no-dev`. `Depends()`, `File()`, and `Query()` are ignored under rule B008 because that is how FastAPI declares dependencies.

## Next steps

- Per-user company access: an association table, and a membership check in `get_verified_company`.
- Streaming the customer-ready text after the structured fields are saved.
- `pgvector` when a guideline no longer fits in one prompt.

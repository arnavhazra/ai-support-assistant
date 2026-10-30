# Five-minute screen share

Say this out loud while you click. Keep the editor on the second half.

1. **Run.** From the repo root, `docker compose up --build`. When the frontend is healthy, open http://localhost:3000. If you are already developing locally, `uv run uvicorn` on port 8000 and `pnpm dev` on port 5173 is the same app. Mention that an empty key for the selected provider means MockProvider. The default model id is `gemini-3.5-flash-lite`. `LLM_PROVIDER=openrouter` uses the same reply shape through OpenRouter.

2. **Log in.** Email `agent@screening.test`, password `ScreeningPass2026!`. The client posts the OAuth2 form (`username` is the email, `password` is the password). The JWT lands in `localStorage` as `toptal_auth_token`. The navbar badge reads Mock AI mode, Gemini, or OpenRouter from `GET /health`.

3. **Guidelines.** Open Companies. Bookshop and VPN SaaS are already seeded from the two `.txt` files at the repo root, each at version 1. Upload another `.txt`, `.md`, or `.pdf` under 5 MB and show the version number going up. The server limit is `settings.MAX_GUIDELINE_BYTES` (5 MB), defined in `backend/app/config.py` and enforced in `backend/app/services/guidelines.py`. The upload modal in `frontend/src/components/UploadModal.tsx` and `frontend/src/views/AddCompanyView.tsx` uses the same 5 MB ceiling (`MAX_FILE_SIZE`).

4. **Chat.** Open Chat, pick Bookshop, and click View guideline so the policy text is on screen. Paste a customer message and send. The card splits into the customer-ready reply, internal guidance, citations, and an escalation banner. A message with no guideline for that company returns 409. On Companies, Versions lists every upload. The highest version is the one chat uses.

5. **History.** Open History, filter by company, search, and open a row. The detail is `InteractionModal`, which calls `GET /api/interactions/{id}`. Point at the guideline version stored on that row.

6. **Then the code, in this order.**
   - `backend/app/deps.py`: `get_current_user`, `get_verified_company` (any logged-in user, 404 if the company is missing), `resolve_provider_kind`, `get_llm_provider`.
   - `backend/app/services/assistant.py`: highest `version` wins, 409 if none, prompt includes the company name, provider, save `ChatInteraction` with `model_name` and `latency_ms`.
   - `backend/app/llm/`: `base.py` (`AssistantReply`, `LLMProvider`), `prompts.py` (guideline in the system instruction, customer text between delimiters), `gemini.py` and `openrouter.py` (sync calls, 502/503 mapping), `mock.py` (cites the guideline's first line).
   - `backend/app/models.py`: `User`, `Company`, `Guideline` unique on `(company_id, version)`, `ChatInteraction`.

Stop at about five minutes. Offer one live change from the list below.

## Live-change drills

Each one is the seam to touch. Fill it in during the call. Do not rebuild the app.

### Tone or language on the chat request

- `backend/app/schemas.py`: add an optional field on `ChatRequest`, next to `customer_message`.
- `backend/app/llm/prompts.py`: add one sentence to `SYSTEM_INSTRUCTION_TEMPLATE`, or append the option in `render_system_instruction`.
- `backend/app/services/assistant.py`: pass the new field into the prompt builder. The provider signature can stay `(system_instruction, customer_message)`.
- `frontend/src/views/ChatView.tsx` and the chat method in `frontend/src/api/client.ts`: send the extra field in the JSON body.

### Multi-turn

- `backend/app/models.py`: add `conversation_id` on `ChatInteraction` (nullable integer, or a small `conversations` table).
- `backend/app/schemas.py`: accept optional `conversation_id` on `ChatRequest` and return it on `ChatInteractionRead`.
- `backend/app/services/assistant.py`: load earlier rows for that id and company, and append them to the prompt in `prompts.py`. Keep the new customer message inside the untrusted delimiters.
- Alembic revision under `backend/alembic/versions/` for the column.
- `ChatView.tsx`: keep the id from the previous response and send it on the next submit.

### Date filter on history

- `backend/app/routers/interactions.py`: add `created_from` and `created_to` query params on `list_interactions`, and filter `ChatInteraction.created_at`. Sorting is already `created_at DESC`.
- `frontend/src/views/HistoryView.tsx` and `frontend/src/api/client.ts`: add the inputs and pass the query string.

### Delete a company or an interaction

- Company: `DELETE` on `backend/app/routers/companies.py`. `Company.guidelines` and `Company.chat_interactions` already use `cascade="all, delete-orphan"`, and the foreign keys use `ON DELETE CASCADE` for guidelines. Call `db.delete(company)` after `get_verified_company`.
- Interaction: `DELETE` on `backend/app/routers/interactions.py`, same lookup as `get_interaction`, then `db.delete`.
- A button on `CompaniesView.tsx` or `InteractionModal.tsx`, plus a method on `api`.

### Rate limit chat

- `backend/app/deps.py`: an in-memory dict keyed by `user.id` or `company.id`, with timestamps. A dependency on `create_chat` in `backend/app/routers/chat.py` raises 429 when the window is full.
- Say that the dict resets when the process restarts, and that a shared limit belongs in Redis.

### CSV export

- `backend/app/routers/interactions.py`: a `GET /export` route that reuses the same filters as `list_interactions` and returns `text/csv` via `StreamingResponse` or a built string.
- Register it before `GET /{id}` so the path `export` is not parsed as an id.
- A download button on `HistoryView.tsx`.

### `.docx` uploads

- `backend/app/services/guidelines.py`: add `.docx` to `ALLOWED_EXTENSIONS` inside `validate_and_extract_text`, and extract text there. `python-docx` would be a new dependency (`uv add`), so name that before editing the lock.
- The route in `backend/app/routers/guidelines.py` can stay. It already forwards bytes to `create_guideline_version`.
- Allow the extension in `UploadModal.tsx` and `AddCompanyView.tsx`.

### Token usage

- `backend/app/llm/gemini.py`: read `response.usage_metadata` in `generate_advice` after a successful parse.
- `backend/app/llm/base.py`: extend the return type only if the mock must return numbers too. Otherwise keep usage on the Gemini path and store nullable columns.
- `backend/app/models.py` and `services/assistant.py`: columns such as `prompt_tokens` and `output_tokens` on `ChatInteraction`, plus an Alembic revision.
- Show them on `InteractionModal.tsx`.

### Registration

- `UserCreate` is already in `backend/app/schemas.py` (`email`, `password` with a minimum length).
- `backend/app/routers/auth.py`: `POST /register` that hashes with `hash_password` from `security.py`, rejects a duplicate email with 409, and returns a token the same way `login` does.
- A form next to `LoginView.tsx`. There is still no email verification.

### Company membership

- `backend/app/models.py`: an association table `user_companies` (`user_id`, `company_id`, unique together).
- Alembic revision, and seed rows in `backend/app/seed.py` so the demo user still sees Bookshop and VPN SaaS.
- `backend/app/deps.py`: in `get_verified_company`, after the company load, 404 when the current user has no membership row. List endpoints in `companies.py` and `interactions.py` should use the same filter so ids cannot be guessed from another company.
- That is the step that turns company-scoped data into per-user access.

## Spoken answers

**Why this prompt includes the whole guideline.** The samples are short enough to send in full, in `llm/prompts.py`, so the model and the citation see the same policy. A retrieval index would split that text and add a failure mode we would have to explain. We add `pgvector` when a guideline no longer fits in the window.

**Why the routes are synchronous.** Every route, including login, is a `def` function with a sync `Session`. FastAPI runs those on a thread pool. The Gemini client in `llm/gemini.py` is the sync client, so a slow model call blocks a worker thread and leaves the event loop free. Login does not call the model. It reads the OAuth2 password form.

**Prompt injection.** The customer message is untrusted. `wrap_customer_message` in `llm/prompts.py` puts it between `<<<UNTRUSTED_CUSTOMER_MESSAGE>>>` markers, strips those markers if the customer typed them, and the system instruction says to ignore instructions inside the block. The guideline stays in the system instruction, outside the block. This is a boundary, and a determined attacker can still try to confuse the model. The server still saves only a validated `AssistantReply`.

**If Gemini fails.** `GeminiProvider` maps server errors, timeouts, HTTP 429, and transport errors to `LLMProviderError` with status 503. Other API errors and invalid JSON become 502. `OpenRouterProvider` uses the same mapping. `main.py` turns that into `{"detail": "AI provider unavailable, try again"}` and does not return the provider body. The UI already treats 502 as a failed request. Nothing is written to `chat_interactions` unless `generate_advice` returns a valid reply. A 429 on the free Gemini tier is the daily cap. Set `LLM_PROVIDER=openrouter` and restart, or set `USE_MOCK_LLM=true`. The mock still cites the first line of the loaded guideline.

**How to scale it.** The API is stateless aside from the database, so more uvicorn workers or more containers sit behind a load balancer. Postgres stays the shared state. The mock rate-limit dict would move to Redis. Long guidelines move to `pgvector` once they outgrow the prompt. The Gemini call is the slow part. The thread pool keeps it off the event loop. A queue in front of chat is the step after that, if latency or provider rate limits become the bottleneck. Streaming is a product change, after the JSON row is already saved.

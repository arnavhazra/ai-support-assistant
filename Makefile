.PHONY: setup dev lint typecheck test eval smoke build audit

setup:
	cd backend && uv sync
	cd frontend && corepack pnpm install --frozen-lockfile

dev:
	@echo "backend: cd backend && uv run uvicorn app.main:app --reload"
	@echo "frontend: cd frontend && corepack pnpm dev"

lint:
	cd backend && uv run ruff check app tests
	cd frontend && corepack pnpm lint

typecheck:
	cd frontend && corepack pnpm build

test:
	cd backend && uv run pytest -q

eval:
	cd backend && uv run pytest -q tests/test_chat.py

smoke:
	cd backend && uv run python -c "from fastapi.testclient import TestClient; from app.main import app; c=TestClient(app); assert c.get('/health').status_code == 200; assert c.get('/readyz').status_code == 200; print('smoke ok: 2 routes')"

build:
	cd frontend && corepack pnpm build

audit:
	cd frontend && corepack pnpm audit --prod --audit-level=high

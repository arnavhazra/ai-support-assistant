import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.deps import get_llm_provider
from app.llm.mock import MockProvider
from app.main import app
from app.models import Company, Guideline, User
from app.security import hash_password

# Use an in-memory SQLite database with StaticPool for test isolation
TEST_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    """Create a fresh database schema for each test."""
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()

    # Seed test user
    user = User(
        email="agent@screening.test",
        password_hash=hash_password("ScreeningPass2026!"),
    )
    session.add(user)
    session.commit()
    session.refresh(user)

    # Seed test company
    company = Company(
        name="Test Bookshop",
        description="A bookstore company for automated testing.",
    )
    session.add(company)
    session.commit()
    session.refresh(company)

    # Seed initial guideline v1
    guideline = Guideline(
        company_id=company.id,
        version=1,
        filename="test_guidelines.txt",
        content_type="text/plain",
        content="Support guideline rules:\n1. Shipping issues: check tracking.\n2. Refund: 30 days.",
        sha256_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        char_count=73,
    )
    session.add(guideline)
    session.commit()

    yield session

    session.close()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db_session):
    """FastAPI test client with dependency override for db session."""
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_llm_provider] = lambda: MockProvider()
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture(scope="function")
def auth_headers(client):
    """Obtain a valid bearer token for the demo user."""
    response = client.post(
        "/api/auth/login",
        data={"username": "agent@screening.test", "password": "ScreeningPass2026!"},
    )
    assert response.status_code == 200
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}

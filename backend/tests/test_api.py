import io

import pypdf

from app.security import create_access_token, decode_access_token, hash_password, verify_password


def test_cors_origins_accept_comma_separated_and_json(monkeypatch):
    from app.config import Settings

    monkeypatch.setenv(
        "CORS_ORIGINS",
        "http://localhost:3000, http://localhost:5173",
    )
    comma = Settings()
    assert comma.CORS_ORIGINS == ["http://localhost:3000", "http://localhost:5173"]

    monkeypatch.setenv("CORS_ORIGINS", '["http://127.0.0.1:3000"]')
    as_json = Settings()
    assert as_json.CORS_ORIGINS == ["http://127.0.0.1:3000"]


def test_health_check(client):
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "gemini_model" in data
    assert "mock_mode" in data
    assert data["provider"] in {"mock", "gemini", "openrouter"}
    assert data["mock_mode"] is (data["provider"] == "mock")


def test_companies_and_guidelines_require_auth(client):
    listing = client.get("/api/companies")
    created = client.post("/api/companies", json={"name": "Closed"})
    guidelines = client.get("/api/companies/1/guidelines")
    assert listing.status_code == 401
    assert created.status_code == 401
    assert guidelines.status_code == 401


def test_auth_login_json_is_rejected(client):
    """Login is the OAuth2 password form, so a JSON body is not accepted."""
    response = client.post(
        "/api/auth/login",
        json={"email": "agent@screening.test", "password": "ScreeningPass2026!"},
    )
    assert response.status_code == 422


def test_auth_login_form_success(client):
    response = client.post(
        "/api/auth/login",
        data={"username": "agent@screening.test", "password": "ScreeningPass2026!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == "agent@screening.test"


def test_auth_login_invalid_credentials(client):
    response = client.post(
        "/api/auth/login",
        data={"username": "agent@screening.test", "password": "WrongPassword!"},
    )
    assert response.status_code == 401
    assert "Incorrect email or password" in response.json()["detail"]


def test_auth_me_authenticated(client, auth_headers):
    response = client.get("/api/auth/me", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "agent@screening.test"
    assert "id" in data


def test_auth_me_unauthorized(client):
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_list_companies(client, auth_headers):
    response = client.get("/api/companies", headers=auth_headers)
    assert response.status_code == 200
    companies = response.json()
    assert len(companies) >= 1
    comp = companies[0]
    assert comp["name"] == "Test Bookshop"
    assert comp["active_guideline"] is not None
    assert comp["active_guideline"]["version"] == 1
    assert comp["conversation_count"] == 0


def test_create_company(client, auth_headers):
    response = client.post(
        "/api/companies",
        headers=auth_headers,
        json={"name": "New Corp", "description": "A new test enterprise"},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == "New Corp"
    assert data["active_guideline"] is None
    assert data["conversation_count"] == 0


def test_create_duplicate_company(client, auth_headers):
    response = client.post(
        "/api/companies",
        headers=auth_headers,
        json={"name": "Test Bookshop", "description": "Duplicate name test"},
    )
    assert response.status_code == 400
    assert "already exists" in response.json()["detail"]


def test_get_company_detail(client, auth_headers):
    response = client.get("/api/companies/1", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Test Bookshop"
    assert len(data["guidelines"]) == 1
    assert data["guidelines"][0]["version"] == 1


def test_get_nonexistent_company(client, auth_headers):
    response = client.get("/api/companies/9999", headers=auth_headers)
    assert response.status_code == 404


def test_upload_guideline_txt_increments_version(client, auth_headers):
    content = b"Updated support policy v2:\nAll refunds processed in 14 days."
    files = {"file": ("policy.txt", content, "text/plain")}

    response = client.post(
        "/api/companies/1/guidelines",
        headers=auth_headers,
        files=files,
    )
    assert response.status_code == 201
    data = response.json()
    assert data["version"] == 2
    assert data["filename"] == "policy.txt"
    assert data["char_count"] == len(content.decode("utf-8"))
    assert "Updated support policy v2" in data["content"]
    me = client.get("/api/auth/me", headers=auth_headers)
    assert data["uploaded_by"] == me.json()["id"]

    # Verify company detail now shows active_guideline v2
    comp_res = client.get("/api/companies/1", headers=auth_headers)
    assert comp_res.json()["active_guideline"]["version"] == 2
    assert len(comp_res.json()["guidelines"]) == 2


def test_upload_guideline_put_replacement(client, auth_headers):
    content = b"# Markdown Policy v3\nNew rules for support agents."
    files = {"file": ("guide.md", content, "text/markdown")}

    response = client.put(
        "/api/companies/1/guideline",
        headers=auth_headers,
        files=files,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["version"] == 2
    assert data["filename"] == "guide.md"


def test_upload_guideline_too_large(client, auth_headers, monkeypatch):
    from app.services import guidelines as guidelines_service

    monkeypatch.setattr(guidelines_service.settings, "MAX_GUIDELINE_BYTES", 16)
    files = {"file": ("big.txt", b"x" * 17, "text/plain")}
    response = client.post(
        "/api/companies/1/guidelines",
        headers=auth_headers,
        files=files,
    )
    assert response.status_code == 400
    assert "limit" in response.json()["detail"].lower()


def test_upload_guideline_empty_file(client, auth_headers):
    files = {"file": ("empty.txt", b"", "text/plain")}
    response = client.post(
        "/api/companies/1/guidelines",
        headers=auth_headers,
        files=files,
    )
    assert response.status_code == 400
    assert "empty" in response.json()["detail"].lower()


def test_upload_guideline_unsupported_format(client, auth_headers):
    files = {"file": ("binary.exe", b"MZ...", "application/octet-stream")}
    response = client.post(
        "/api/companies/1/guidelines",
        headers=auth_headers,
        files=files,
    )
    assert response.status_code == 400
    assert "unsupported file type" in response.json()["detail"].lower()


def test_upload_guideline_pdf(client, auth_headers):
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

    writer = pypdf.PdfWriter()
    page = writer.add_blank_page(width=300, height=300)

    stream = DecodedStreamObject()
    stream.set_data(b"BT /F1 12 Tf 50 250 Td (PDF Guideline Policy Text) Tj ET")
    page[NameObject("/Contents")] = writer._add_object(stream)

    font_dict = DictionaryObject({
        NameObject("/Type"): NameObject("/Font"),
        NameObject("/Subtype"): NameObject("/Type1"),
        NameObject("/BaseFont"): NameObject("/Helvetica"),
    })
    font_ref = writer._add_object(font_dict)
    page[NameObject("/Resources")] = DictionaryObject({
        NameObject("/Font"): DictionaryObject({
            NameObject("/F1"): font_ref
        })
    })

    buf = io.BytesIO()
    writer.write(buf)
    pdf_bytes = buf.getvalue()

    files = {"file": ("manual.pdf", pdf_bytes, "application/pdf")}
    response = client.post(
        "/api/companies/1/guidelines",
        headers=auth_headers,
        files=files,
    )
    assert response.status_code == 201
    data = response.json()
    assert data["version"] == 2
    assert "PDF Guideline Policy Text" in data["content"]


def test_security_password_hashing():
    pwd = "MySecretPassword123!"
    hashed = hash_password(pwd)
    assert hashed != pwd
    assert verify_password(pwd, hashed) is True
    assert verify_password("WrongPassword", hashed) is False


def test_security_jwt_token():
    token = create_access_token(subject="42")
    payload = decode_access_token(token)
    assert payload is not None
    assert payload["sub"] == "42"
    assert "exp" in payload

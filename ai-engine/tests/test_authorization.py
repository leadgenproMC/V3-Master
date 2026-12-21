import asyncio
import json
import base64
import hmac
import hashlib
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from main import (
    AI_GENERATE_FEATURE,
    OllamaClient,
    PLAN_FEATURE_MAP,
    _check_ai_entitlement,
    _compute_effective_plan,
    _get_organization_member,
    _get_workspace,
    _get_workspace_billing,
    _get_workspace_member_role,
    _supabase_get,
    _validate_supabase_jwt,
    app,
)

# Configurar variable de entorno necesaria para _supabase_get
import os as _os
_os.environ.setdefault("SUPABASE_ANON_KEY", "test-anon-key")
import main as _main_module
_main_module._SUPABASE_ANON_KEY = "test-anon-key"


@pytest.fixture(autouse=True)
def _ensure_supabase_anon_key(monkeypatch):
    from types import SimpleNamespace
    import main as _m
    _m._SUPABASE_ANON_KEY = "test-anon-key"
    monkeypatch.setattr(_m, "AI_PROVIDER", "ollama")
    monkeypatch.setattr(
        _m,
        "ollama",
        SimpleNamespace(chat=AsyncMock()),
    )

VALID_UUID = "12345678-1234-1234-1234-123456789012"

TEST_REQUEST_BODY = {
    "workspace_id": VALID_UUID,
    "capability": "ai.analyze",
    "question": "¿Cuál es el análisis de este prospecto?",
    "context": {},
    "language": "es",
    "messages": [],
}


def _make_jwt_header(kid="test-kid-1"):
    header = {"alg": "ES256", "typ": "JWT", "kid": kid}
    return base64.urlsafe_b64encode(json.dumps(header).encode()).rstrip(b"=").decode()


def _make_jwt_payload(sub=VALID_UUID, issuer="https://test-project.supabase.co/auth/v1", audience="authenticated", exp=None):
    payload = {"sub": str(sub), "iss": issuer, "aud": audience}
    if exp is not None:
        payload["exp"] = exp
    return base64.urlsafe_b64encode(json.dumps(payload).encode()).rstrip(b"=").decode()


def _make_fake_jwt(header_b64, payload_b64, signature="fake_signature"):
    return f"{header_b64}.{payload_b64}.{signature}"


VALID_JWT = _make_fake_jwt(_make_jwt_header(), _make_jwt_payload())

VALID_JWT_NO_KID = _make_fake_jwt(
    base64.urlsafe_b64encode(json.dumps({"alg": "ES256", "typ": "JWT"}).encode()).rstrip(b"=").decode(),
    _make_jwt_payload(),
)

EXPIRED_JWT = _make_fake_jwt(
    _make_jwt_header(),
    _make_jwt_payload(exp=0),
)

WRONG_ISSUER_JWT = _make_fake_jwt(
    _make_jwt_header(),
    _make_jwt_payload(issuer="https://wrong-project.supabase.co/auth/v1"),
)

WRONG_AUDIENCE_JWT = _make_fake_jwt(
    _make_jwt_header(),
    _make_jwt_payload(audience="wrong-audience"),
)


class MockResponse:
    def __init__(self, json_data, status_code=200):
        self._json = json_data
        self.status_code = status_code

    def raise_for_status(self):
        if self.status_code >= 400:
            from httpx import HTTPStatusError
            raise HTTPStatusError("Error", request=MagicMock(), response=self)

    def json(self):
        return self._json


@pytest.fixture
def client():
    return TestClient(app)


def _make_get_mock(return_value, status_code=200):
    mock_response = MockResponse(return_value, status_code)
    mock_client = AsyncMock()
    mock_client.get = AsyncMock(return_value=mock_response)
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)
    return mock_client


def _patch_supabase_get(return_value, status_code=200):
    mock_client = _make_get_mock(return_value, status_code)
    return patch("httpx.AsyncClient", return_value=mock_client)


def _mock_jwks_with_key(kid="test-kid-1", alg="ES256"):
    return {
        "keys": [
            {
                "kty": "EC",
                "kid": kid,
                "use": "sig",
                "alg": alg,
                "crv": "P-256",
                "x": "test_x_value",
                "y": "test_y_value",
            }
        ]
    }


# =====================================================================
# SECCIÓN A: Pruebas de validación JWT (_validate_supabase_jwt)
# =====================================================================

@pytest.mark.asyncio
async def test_validate_jwt_success_with_valid_kid():
    jwks = _mock_jwks_with_key()
    with patch("main._fetch_jwks", new=AsyncMock(return_value=jwks)), \
         patch("main.jwk.construct", new=MagicMock()), \
         patch("main.jwt.decode", new=MagicMock(return_value={"sub": VALID_UUID})):
        payload, user_id = await _validate_supabase_jwt(VALID_JWT)
        assert user_id == VALID_UUID


@pytest.mark.asyncio
async def test_validate_jwt_no_kid_in_header():
    with pytest.raises(HTTPException) as exc:
        await _validate_supabase_jwt(VALID_JWT_NO_KID)
    assert exc.value.status_code == 401
    assert exc.value.detail == "AI_AUTH_INVALID"


@pytest.mark.asyncio
async def test_validate_jwt_unknown_kid():
    jwks = _mock_jwks_with_key(kid="different-kid")
    with patch("main._fetch_jwks", new=AsyncMock(return_value=jwks)):
        with pytest.raises(HTTPException) as exc:
            await _validate_supabase_jwt(VALID_JWT)
        assert exc.value.status_code == 401
        assert exc.value.detail == "AI_AUTH_INVALID"


@pytest.mark.asyncio
async def test_validate_jwt_jwks_unavailable():
    from main import JWKSUnavailableError
    import main as _main_module
    _main_module._JWKS_CACHE = None
    _main_module._JWKS_CACHE_TIME = 0.0
    with patch("main._fetch_jwks", new=AsyncMock(side_effect=JWKSUnavailableError("Network error"))):
        with pytest.raises(HTTPException) as exc:
            await _validate_supabase_jwt(VALID_JWT)
        assert exc.value.status_code == 503
        assert exc.value.detail == "AI_AUTH_UNAVAILABLE"


@pytest.mark.asyncio
async def test_validate_jwt_expired_token():
    jwks = _mock_jwks_with_key()
    with patch("main._fetch_jwks", new=AsyncMock(return_value=jwks)), \
         patch("main.jwk.construct", new=MagicMock()), \
         patch("main.jwt.decode", new=MagicMock(side_effect=__import__("jose").exceptions.ExpiredSignatureError())):
        with pytest.raises(HTTPException) as exc:
            await _validate_supabase_jwt(EXPIRED_JWT)
        assert exc.value.status_code == 401
        assert exc.value.detail == "AI_AUTH_EXPIRED"


@pytest.mark.asyncio
async def test_validate_jwt_wrong_issuer():
    jwks = _mock_jwks_with_key()
    with patch("main._fetch_jwks", new=AsyncMock(return_value=jwks)), \
         patch("main.jwk.construct", new=MagicMock()), \
         patch("main.jwt.decode", new=MagicMock(side_effect=__import__("jose").exceptions.JWTClaimsError())):
        with pytest.raises(HTTPException) as exc:
            await _validate_supabase_jwt(WRONG_ISSUER_JWT)
        assert exc.value.status_code == 401
        assert exc.value.detail == "AI_AUTH_INVALID"


@pytest.mark.asyncio
async def test_validate_jwt_wrong_audience():
    jwks = _mock_jwks_with_key()
    with patch("main._fetch_jwks", new=AsyncMock(return_value=jwks)), \
         patch("main.jwk.construct", new=MagicMock()), \
         patch("main.jwt.decode", new=MagicMock(side_effect=__import__("jose").exceptions.JWTClaimsError())):
        with pytest.raises(HTTPException) as exc:
            await _validate_supabase_jwt(WRONG_AUDIENCE_JWT)
        assert exc.value.status_code == 401
        assert exc.value.detail == "AI_AUTH_INVALID"


# =====================================================================
# SECCIÓN B: Pruebas de funciones auxiliares (sin JWT real)
# =====================================================================

def test_compute_effective_plan_free_always_free():
    assert _compute_effective_plan("free", None) == "free"
    assert _compute_effective_plan("free", "canceled") == "free"
    assert _compute_effective_plan("free", "past_due") == "free"


def test_compute_effective_plan_pro_with_active_subscription():
    assert _compute_effective_plan("pro", "active") == "pro"
    assert _compute_effective_plan("pro", "trialing") == "pro"


def test_compute_effective_plan_pro_with_inactive_subscription():
    assert _compute_effective_plan("pro", "canceled") == "free"
    assert _compute_effective_plan("pro", "past_due") == "free"
    assert _compute_effective_plan("pro", "incomplete") == "free"
    assert _compute_effective_plan("pro", None) == "free"


def test_compute_effective_plan_premium_with_active_subscription():
    assert _compute_effective_plan("premium", "active") == "premium"


def test_compute_effective_plan_premium_with_inactive_subscription():
    assert _compute_effective_plan("premium", "canceled") == "free"


def test_plan_feature_map_ai_generate_in_all_plans():
    for plan, features in PLAN_FEATURE_MAP.items():
        assert AI_GENERATE_FEATURE in features, f"{plan} no incluye {AI_GENERATE_FEATURE}"


@pytest.mark.asyncio
async def test_supabase_get_raises_when_anon_key_missing():
    with patch.dict("os.environ", {"SUPABASE_ANON_KEY": ""}):
        import main
        main._SUPABASE_ANON_KEY = ""
        with pytest.raises(HTTPException) as exc:
            await _supabase_get("token", "workspaces", {"select": "id"})
        assert exc.value.status_code == 503


@pytest.mark.asyncio
async def test_get_workspace_returns_none_when_empty():
    with _patch_supabase_get([]):
        result = await _get_workspace(VALID_JWT, VALID_UUID)
        assert result is None


@pytest.mark.asyncio
async def test_get_workspace_returns_record():
    mock_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2b"}]
    with _patch_supabase_get(mock_data):
        result = await _get_workspace(VALID_JWT, VALID_UUID)
        assert result is not None
        assert result["id"] == VALID_UUID


@pytest.mark.asyncio
async def test_get_workspace_member_role_returns_none_when_empty():
    with _patch_supabase_get([]):
        result = await _get_workspace_member_role(VALID_JWT, VALID_UUID, VALID_UUID)
        assert result is None


@pytest.mark.asyncio
async def test_get_workspace_member_role_returns_role():
    mock_data = [{"role": "member"}]
    with _patch_supabase_get(mock_data):
        result = await _get_workspace_member_role(VALID_JWT, VALID_UUID, VALID_UUID)
        assert result == "member"


@pytest.mark.asyncio
async def test_get_organization_member_returns_none_when_empty():
    with _patch_supabase_get([]):
        result = await _get_organization_member(VALID_JWT, "org-123", VALID_UUID)
        assert result is None


@pytest.mark.asyncio
async def test_get_organization_member_returns_record():
    mock_data = [{"id": "om-123"}]
    with _patch_supabase_get(mock_data):
        result = await _get_organization_member(VALID_JWT, "org-123", VALID_UUID)
        assert result is not None


@pytest.mark.asyncio
async def test_get_workspace_billing_returns_none_when_empty():
    with _patch_supabase_get([]):
        result = await _get_workspace_billing(VALID_JWT, VALID_UUID)
        assert result is None


@pytest.mark.asyncio
async def test_get_workspace_billing_returns_record():
    mock_data = [{"plan": "pro", "subscription_status": "active"}]
    with _patch_supabase_get(mock_data):
        result = await _get_workspace_billing(VALID_JWT, VALID_UUID)
        assert result is not None
        assert result["plan"] == "pro"


@pytest.mark.asyncio
async def test_check_ai_entitlement_free_plan_passes():
    mock_data = [{"plan": "free", "subscription_status": "active"}]
    with _patch_supabase_get(mock_data):
        await _check_ai_entitlement(VALID_JWT, VALID_UUID)


@pytest.mark.asyncio
async def test_check_ai_entitlement_pro_plan_passes():
    mock_data = [{"plan": "pro", "subscription_status": "active"}]
    with _patch_supabase_get(mock_data):
        await _check_ai_entitlement(VALID_JWT, VALID_UUID)


@pytest.mark.asyncio
async def test_check_ai_entitlement_premium_plan_passes():
    mock_data = [{"plan": "premium", "subscription_status": "active"}]
    with _patch_supabase_get(mock_data):
        await _check_ai_entitlement(VALID_JWT, VALID_UUID)


@pytest.mark.asyncio
async def test_check_ai_entitlement_no_billing_record():
    with _patch_supabase_get([]):
        with pytest.raises(HTTPException) as exc:
            await _check_ai_entitlement(VALID_JWT, VALID_UUID)
        assert exc.value.status_code == 403
        assert exc.value.detail == "AI_FEATURE_NOT_ENABLED"


# =====================================================================
# SECCIÓN C: Pruebas del endpoint /analyze con autorización completa
# =====================================================================

def _mock_validate_jwt_success(user_id=VALID_UUID):
    return patch("main._validate_supabase_jwt", new=AsyncMock(return_value=({}, user_id)))


def _mock_validate_jwt_failure(status_code=401, detail="AI_AUTH_INVALID"):
    return patch("main._validate_supabase_jwt", new=AsyncMock(side_effect=HTTPException(status_code=status_code, detail=detail)))


def test_analyze_missing_bearer_token(client):
    response = client.post("/analyze", json=TEST_REQUEST_BODY)
    assert response.status_code == 401
    assert response.json()["detail"] == "AI_AUTH_REQUIRED"


def test_analyze_invalid_token(client):
    response = client.post(
        "/analyze",
        json=TEST_REQUEST_BODY,
        headers={"Authorization": "Bearer invalid.token.here"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "AI_AUTH_INVALID"


def test_analyze_workspace_id_required(client):
    body = {**TEST_REQUEST_BODY, "workspace_id": ""}
    with _mock_validate_jwt_success():
        response = client.post(
            "/analyze",
            json=body,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 400
    assert response.json()["detail"] == "AI_WORKSPACE_ID_REQUIRED"


def test_analyze_workspace_id_invalid_format(client):
    body = {**TEST_REQUEST_BODY, "workspace_id": "not-a-uuid"}
    with _mock_validate_jwt_success():
        response = client.post(
            "/analyze",
            json=body,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 400
    assert response.json()["detail"] == "AI_WORKSPACE_ID_INVALID"


def test_analyze_workspace_not_found(client):
    with _mock_validate_jwt_success(), \
         _patch_supabase_get([]):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 403
    assert response.json()["detail"] == "WORKSPACE_ACCESS_DENIED"


def test_analyze_no_workspace_membership(client):
    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2b"}]
    with _mock_validate_jwt_success(), \
         _patch_supabase_get(workspace_data):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 403
    assert response.json()["detail"] == "WORKSPACE_ACCESS_DENIED"


def test_analyze_no_organization_membership(client):
    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2b"}]
    member_data = [{"role": "member"}]
    org_empty = []

    responses = iter([MockResponse(workspace_data), MockResponse(member_data), MockResponse(org_empty)])
    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=lambda *a, **k: next(responses))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with _mock_validate_jwt_success(), \
         patch("httpx.AsyncClient", return_value=mock_client):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 403
    assert response.json()["detail"] == "ORGANIZATION_ACCESS_DENIED"


def test_analyze_b2c_authorized_member(client):
    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2c"}]
    member_data = [{"role": "member"}]
    org_data = [{"id": "om-123"}]
    billing_data = [{"plan": "free", "subscription_status": "active"}]

    responses = iter([MockResponse(workspace_data), MockResponse(member_data), MockResponse(org_data), MockResponse(billing_data)])

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=lambda *a, **k: next(responses))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with _mock_validate_jwt_success(), \
         patch("httpx.AsyncClient", return_value=mock_client), \
         patch("main.ollama.chat", new=AsyncMock(return_value="mock ollama result")):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 200
    data = response.json()
    assert data["capability"] == "ai.analyze"


def test_analyze_b2b_authorized_member(client):
    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": "owner-123", "tenant_type": "b2b"}]
    member_data = [{"role": "admin"}]
    org_data = [{"id": "om-123"}]
    billing_data = [{"plan": "pro", "subscription_status": "active"}]

    responses = iter([MockResponse(workspace_data), MockResponse(member_data), MockResponse(org_data), MockResponse(billing_data)])

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=lambda *a, **k: next(responses))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with _mock_validate_jwt_success(), \
         patch("httpx.AsyncClient", return_value=mock_client), \
         patch("main.ollama.chat", new=AsyncMock(return_value="mock ollama result")):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 200
    data = response.json()
    assert data["capability"] == "ai.analyze"


def test_analyze_premium_plan_authorized(client):
    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2b"}]
    member_data = [{"role": "owner"}]
    org_data = [{"id": "om-123"}]
    billing_data = [{"plan": "premium", "subscription_status": "active"}]

    responses = iter([MockResponse(workspace_data), MockResponse(member_data), MockResponse(org_data), MockResponse(billing_data)])

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=lambda *a, **k: next(responses))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with _mock_validate_jwt_success(), \
         patch("httpx.AsyncClient", return_value=mock_client), \
         patch("main.ollama.chat", new=AsyncMock(return_value="mock ollama result")):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 200


def test_analyze_entitlement_not_enabled(client):
    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2b"}]
    member_data = [{"role": "member"}]
    org_data = [{"id": "om-123"}]
    # Sin registro de facturación → entitlement denegado
    billing_data = []

    responses = iter([MockResponse(workspace_data), MockResponse(member_data), MockResponse(org_data), MockResponse(billing_data)])

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=lambda *a, **k: next(responses))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with _mock_validate_jwt_success(), \
         patch("httpx.AsyncClient", return_value=mock_client):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 403
    assert response.json()["detail"] == "AI_FEATURE_NOT_ENABLED"


def test_analyze_ollama_error_sanitizes_internal_details(client):
    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2b"}]
    member_data = [{"role": "member"}]
    org_data = [{"id": "om-123"}]
    billing_data = [{"plan": "free", "subscription_status": "active"}]

    responses = iter([MockResponse(workspace_data), MockResponse(member_data), MockResponse(org_data), MockResponse(billing_data)])

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=lambda *a, **k: next(responses))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    async def mock_chat_raises(*args, **kwargs):
        raise ConnectionError("Failed to connect to 127.0.0.1:11434/api/chat")

    with _mock_validate_jwt_success(), \
         patch("httpx.AsyncClient", return_value=mock_client), \
         patch("main.ollama.chat", new=mock_chat_raises):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 502
    body = response.json()
    assert body["detail"] == "AI_PROVIDER_REQUEST_FAILED"
    # No debe contener detalles internos, URLs privadas ni credenciales
    assert "127.0.0.1" not in body["detail"]
    assert "11434" not in body["detail"]
    assert "/api/chat" not in body["detail"]
    assert "ConnectionError" not in body["detail"]
    assert "Failed to connect" not in body["detail"]


def test_analyze_supabase_connection_failure(client):
    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=Exception("Connection refused"))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with _mock_validate_jwt_success(), \
         patch("httpx.AsyncClient", return_value=mock_client):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 503


def test_analyze_supabase_http_error(client):
    mock_client = AsyncMock()
    mock_response = MockResponse(None, status_code=500)
    mock_client.get = AsyncMock(return_value=mock_response)
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with _mock_validate_jwt_success(), \
         patch("httpx.AsyncClient", return_value=mock_client):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 503


def test_analyze_ollama_not_invoked_on_workspace_not_found(client):
    ollama_called = {"n": 0}

    async def mock_chat(*args, **kwargs):
        ollama_called["n"] += 1
        return "should not be called"

    with _mock_validate_jwt_success(), \
         _patch_supabase_get([]), \
         patch("main.ollama.chat", new=mock_chat):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 403
    assert ollama_called["n"] == 0


def test_analyze_ollama_not_invoked_on_no_workspace_membership(client):
    ollama_called = {"n": 0}

    async def mock_chat(*args, **kwargs):
        ollama_called["n"] += 1
        return "should not be called"

    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2b"}]
    with _mock_validate_jwt_success(), \
         _patch_supabase_get(workspace_data), \
         patch("main.ollama.chat", new=mock_chat):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 403
    assert ollama_called["n"] == 0


def test_analyze_ollama_not_invoked_on_no_org_membership(client):
    ollama_called = {"n": 0}

    async def mock_chat(*args, **kwargs):
        ollama_called["n"] += 1
        return "should not be called"

    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2b"}]
    member_data = [{"role": "member"}]

    responses = iter([MockResponse(workspace_data), MockResponse([])])
    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=lambda *a, **k: next(responses))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    with _mock_validate_jwt_success(), \
         patch("httpx.AsyncClient", return_value=mock_client), \
         patch("main.ollama.chat", new=mock_chat):
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 403
    assert ollama_called["n"] == 0


def test_analyze_client_tenant_fields_ignored(client):
    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2c"}]
    member_data = [{"role": "member"}]
    org_data = [{"id": "om-123"}]
    billing_data = [{"plan": "free", "subscription_status": "active"}]

    responses = iter([MockResponse(workspace_data), MockResponse(member_data), MockResponse(org_data), MockResponse(billing_data)])

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=lambda *a, **k: next(responses))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    body_with_fake_tenant = {**TEST_REQUEST_BODY, "tenant_type": "b2b", "owner_type": "organization", "owner_id": "fake-org-id"}

    with _mock_validate_jwt_success(), \
         patch("httpx.AsyncClient", return_value=mock_client), \
         patch("main.ollama.chat", new=AsyncMock(return_value="mock result")):
        response = client.post(
            "/analyze",
            json=body_with_fake_tenant,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 200
    data = response.json()
    assert data["capability"] == "ai.analyze"


def test_analyze_discovery_analysis_format(client):
    workspace_data = [{"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2b"}]
    member_data = [{"role": "member"}]
    org_data = [{"id": "om-123"}]
    billing_data = [{"plan": "free", "subscription_status": "active"}]

    discovery_body = {**TEST_REQUEST_BODY, "capability": "discovery_analysis"}

    responses = iter([MockResponse(workspace_data), MockResponse(member_data), MockResponse(org_data), MockResponse(billing_data)])

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=lambda *a, **k: next(responses))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)

    mock_ollama_content = json.dumps({
        "interpretation": "test",
        "proposed_specification": {"criteria": {}},
        "signals": [],
        "assumptions": [],
        "missing_information": [],
        "questions": [],
    })

    with patch("httpx.AsyncClient", return_value=mock_client), \
         patch("main.ollama.chat", new=AsyncMock(return_value=mock_ollama_content)), \
         _mock_validate_jwt_success():
        response = client.post(
            "/analyze",
            json=discovery_body,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 200
    data = response.json()
    assert data["capability"] == "discovery_analysis"
    assert "interpretation" in data["result"]


# =====================================================================
# SECCIÓN D: Pruebas del cliente Ollama con Cloudflare Access
# =====================================================================

def _make_post_mock(json_data, status_code=200):
    mock_response = MockResponse(json_data, status_code)
    mock_client = AsyncMock()
    mock_client.post = AsyncMock(return_value=mock_response)
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)
    return mock_client


def _patch_ollama_post(return_value, status_code=200):
    mock_client = _make_post_mock(return_value, status_code)
    return patch("httpx.AsyncClient", return_value=mock_client)


def test_ollama_client_local_without_credentials():
    with patch.dict("os.environ", {}, clear=True):
        client = OllamaClient(base_url="http://127.0.0.1:11434", model="qwen2.5:1.5b")
        assert client.base_url == "http://127.0.0.1:11434"
        assert client.model == "qwen2.5:1.5b"
        assert client.timeout == 300.0
        assert client._headers == {}


def test_ollama_client_remote_with_both_credentials():
    with patch.dict("os.environ", {
        "CF_ACCESS_CLIENT_ID": "test-client-id",
        "CF_ACCESS_CLIENT_SECRET": "test-client-secret",
    }, clear=True):
        client = OllamaClient(base_url="https://tunnel.example.com", model="qwen2.5:1.5b")
        assert client._headers == {
            "CF-Access-Client-Id": "test-client-id",
            "CF-Access-Client-Secret": "test-client-secret",
        }


@pytest.mark.asyncio
async def test_ollama_client_sends_both_headers():
    with patch.dict("os.environ", {
        "CF_ACCESS_CLIENT_ID": "test-client-id",
        "CF_ACCESS_CLIENT_SECRET": "test-client-secret",
    }, clear=True):
        client = OllamaClient(base_url="https://tunnel.example.com", model="qwen2.5:1.5b")
        with _patch_ollama_post({"message": {"content": "resp"}}):
            result = await client.chat([{"role": "user", "content": "hola"}])
        assert result == "resp"


def test_ollama_client_no_headers_without_credentials():
    with patch.dict("os.environ", {}, clear=True):
        client = OllamaClient(base_url="http://127.0.0.1:11434", model="qwen2.5:1.5b")
        assert client._headers == {}


def test_ollama_client_partial_credentials_rejected():
    with patch.dict("os.environ", {"CF_ACCESS_CLIENT_ID": "test-client-id"}, clear=True):
        with pytest.raises(ValueError):
            OllamaClient(base_url="https://tunnel.example.com", model="qwen2.5:1.5b")


def test_ollama_client_partial_secret_only_rejected():
    with patch.dict("os.environ", {"CF_ACCESS_CLIENT_SECRET": "test-client-secret"}, clear=True):
        with pytest.raises(ValueError):
            OllamaClient(base_url="https://tunnel.example.com", model="qwen2.5:1.5b")


def test_ollama_client_https_url():
    with patch.dict("os.environ", {}, clear=True):
        client = OllamaClient(base_url="https://mi-tunnel.cloudflare.com", model="qwen2.5:1.5b")
        assert client.base_url == "https://mi-tunnel.cloudflare.com"


def test_ollama_client_model_conserved():
    with patch.dict("os.environ", {}, clear=True):
        client = OllamaClient(base_url="http://127.0.0.1:11434", model="qwen2.5:1.5b")
        assert client.model == "qwen2.5:1.5b"


def test_ollama_client_default_timeout_300():
    with patch.dict("os.environ", {}, clear=True):
        client = OllamaClient(base_url="http://127.0.0.1:11434", model="qwen2.5:1.5b")
        assert client.timeout == 300.0


def test_ollama_client_custom_timeout_valid():
    with patch.dict("os.environ", {"OLLAMA_TIMEOUT": "60"}, clear=True):
        client = OllamaClient(base_url="http://127.0.0.1:11434", model="qwen2.5:1.5b")
        assert client.timeout == 60.0


def test_ollama_client_timeout_empty_rejected():
    with patch.dict("os.environ", {"OLLAMA_TIMEOUT": ""}, clear=True):
        with pytest.raises(ValueError):
            OllamaClient(base_url="http://127.0.0.1:11434", model="qwen2.5:1.5b")


def test_ollama_client_timeout_non_numeric_rejected():
    with patch.dict("os.environ", {"OLLAMA_TIMEOUT": "abc"}, clear=True):
        with pytest.raises(ValueError):
            OllamaClient(base_url="http://127.0.0.1:11434", model="qwen2.5:1.5b")


def test_ollama_client_timeout_negative_rejected():
    with patch.dict("os.environ", {"OLLAMA_TIMEOUT": "-10"}, clear=True):
        with pytest.raises(ValueError):
            OllamaClient(base_url="http://127.0.0.1:11434", model="qwen2.5:1.5b")


def test_ollama_client_error_without_credentials():
    with patch.dict("os.environ", {}, clear=True):
        client = OllamaClient(base_url="http://127.0.0.1:11434", model="qwen2.5:1.5b")
        repr_str = repr(client)
        assert "CF-Access" not in repr_str
        assert "client-id" not in repr_str.lower()
        assert "secret" not in repr_str.lower()

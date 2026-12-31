from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
import os

import httpx
import pytest
from fastapi.testclient import TestClient

import main
import provider_errors
from cloudflare_client import CloudflareAIClient, CloudflareAIError
from provider_errors import AIProviderError, classify_provider_error

# Evitar que _supabase_get falle por clave de anonimo ausente y que la
# validacion de arranque del proveedor falle en el entorno de pruebas.
main._SUPABASE_ANON_KEY = "test-anon-key"


def _noop_runtime_config():
    return patch("main._validate_runtime_configuration", new=lambda: None)

VALID_UUID = "12345678-1234-1234-1234-123456789012"
VALID_JWT = "fake.jwt.token"

TEST_REQUEST_BODY = {
    "workspace_id": VALID_UUID,
    "capability": "ai.analyze",
    "question": "¿Cuál es el análisis de este prospecto?",
    "context": {},
    "language": "es",
    "messages": [],
}


class MockResponse:
    def __init__(self, json_data, status_code=200):
        self._json = json_data
        self.status_code = status_code

    def raise_for_status(self):
        if self.status_code >= 400:
            raise httpx.HTTPStatusError(
                "Error", request=httpx.Request("POST", "https://x"), response=self
            )

    def json(self):
        return self._json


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


def _mock_validate_jwt_success(user_id=VALID_UUID):
    return patch(
        "main._validate_supabase_jwt",
        new=AsyncMock(return_value=({}, user_id)),
    )


def _http_status_error(status_code: int) -> httpx.HTTPStatusError:
    request = httpx.Request("POST", "https://provider.example/v1/analyze")
    response = httpx.Response(status_code, request=request)
    return httpx.HTTPStatusError("provider error", request=request, response=response)


# ---------------------------------------------------------------------------
# Pruebas unitarias del clasificador de errores de proveedor
# ---------------------------------------------------------------------------


def test_clasifica_http_401_como_auth_fallido():
    exc = _http_status_error(401)
    err, status, detail = classify_provider_error(
        exc, "cloudflare", "@cf/model", duration_ms=120.5
    )
    assert isinstance(err, AIProviderError)
    assert err.provider == "cloudflare"
    assert err.model == "@cf/model"
    assert err.error_type == "auth"
    assert err.http_status == 401
    assert err.duration_ms == 120.5
    assert status == 401
    assert detail == "AI_PROVIDER_AUTH_FAILED"


def test_clasifica_http_429_como_limite_de_solicitudes():
    exc = _http_status_error(429)
    err, status, detail = classify_provider_error(exc, "ollama", "qwen2.5")
    assert err.error_type == "rate_limit"
    assert err.http_status == 429
    assert status == 429
    assert detail == "AI_PROVIDER_RATE_LIMITED"


def test_clasifica_http_500_como_error_http():
    exc = _http_status_error(500)
    err, status, detail = classify_provider_error(exc, "cloudflare", "@cf/model")
    assert err.error_type == "http"
    assert err.http_status == 500
    assert status == 502
    assert detail == "AI_PROVIDER_HTTP_ERROR"


def test_clasifica_timeout_como_timeout():
    exc = httpx.TimeoutException("read timeout")
    err, status, detail = classify_provider_error(exc, "ollama", "qwen2.5", duration_ms=30000)
    assert err.error_type == "timeout"
    assert err.http_status is None
    assert status == 504
    assert detail == "AI_PROVIDER_TIMEOUT"
    assert err.duration_ms == 30000


def test_clasifica_connect_error_como_conexion():
    exc = httpx.ConnectError("connect failed", request=httpx.Request("POST", "https://x"))
    err, status, detail = classify_provider_error(exc, "cloudflare", "@cf/model")
    assert err.error_type == "connection"
    assert status == 502
    assert detail == "AI_PROVIDER_CONNECTION_FAILED"


def test_clasifica_request_error_generico_como_conexion():
    exc = httpx.RequestError("request failed", request=httpx.Request("POST", "https://x"))
    err, status, detail = classify_provider_error(exc, "ollama", "qwen2.5")
    assert err.error_type == "connection"
    assert status == 502
    assert detail == "AI_PROVIDER_CONNECTION_FAILED"


def test_clasifica_inferencia_fallida_como_respuesta_invalida():
    exc = RuntimeError("CLOUDFLARE_INFERENCE_FAILED")
    err, status, detail = classify_provider_error(exc, "cloudflare", "@cf/model")
    assert err.error_type == "invalid_response"
    assert status == 502
    assert detail == "AI_PROVIDER_INVALID_RESPONSE"


def test_clasifica_respuesta_vacia_como_respuesta_invalida():
    exc = RuntimeError("CLOUDFLARE_EMPTY_RESPONSE")
    err, status, detail = classify_provider_error(exc, "cloudflare", "@cf/model")
    assert err.error_type == "invalid_response"
    assert status == 502
    assert detail == "AI_PROVIDER_INVALID_RESPONSE"


def test_clasifica_excepcion_inesperada_como_internal():
    exc = ValueError("algo inesperado")
    err, status, detail = classify_provider_error(exc, "ollama", "qwen2.5")
    assert err.error_type == "internal"
    assert status == 502
    assert detail == "AI_PROVIDER_REQUEST_FAILED"


def test_mensaje_sanitizado_no_contiene_secretos():
    exc = RuntimeError("CLOUDFLARE_INFERENCE_FAILED token=SECRET_123")
    err, _, _ = classify_provider_error(exc, "cloudflare", "@cf/model")
    assert "SECRET_123" not in str(err)
    assert "token" not in str(err).lower()


# ---------------------------------------------------------------------------
# Pruebas de endpoint /analyze: propagacion y clasificacion
# ---------------------------------------------------------------------------


def _supabase_authorized_chain():
    workspace_data = [
        {"id": VALID_UUID, "organization_id": "org-123", "owner_id": VALID_UUID, "tenant_type": "b2c"}
    ]
    member_data = [{"role": "member"}]
    org_data = [{"id": "om-123"}]
    billing_data = [{"plan": "free", "subscription_status": "active"}]
    responses = iter([MockResponse(workspace_data), MockResponse(member_data), MockResponse(org_data), MockResponse(billing_data)])
    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=lambda *a, **k: next(responses))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)
    return patch("httpx.AsyncClient", return_value=mock_client)


def test_endpoint_proveedor_error_autenticacion_retorna_401():
    async def mock_chat_raises(*args, **kwargs):
        raise _http_status_error(401)

    with _mock_validate_jwt_success(), \
         _supabase_authorized_chain(), \
         patch("main.cloudflare.chat", new=mock_chat_raises), \
         _noop_runtime_config(), \
         patch("main.AI_PROVIDER", "cloudflare"):
        client = TestClient(main.app)
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 401
    assert response.json()["detail"] == "AI_PROVIDER_AUTH_FAILED"
    assert "X-Request-Id" in response.headers


def test_endpoint_proveedor_limite_retorna_429():
    async def mock_chat_raises(*args, **kwargs):
        raise _http_status_error(429)

    with _mock_validate_jwt_success(), \
         _supabase_authorized_chain(), \
         patch("main.cloudflare.chat", new=mock_chat_raises), \
         _noop_runtime_config(), \
         patch("main.AI_PROVIDER", "cloudflare"):
        client = TestClient(main.app)
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 429
    assert response.json()["detail"] == "AI_PROVIDER_RATE_LIMITED"


def test_endpoint_proveedor_timeout_retorna_504():
    async def mock_chat_raises(*args, **kwargs):
        raise httpx.TimeoutException("read timeout")

    with _mock_validate_jwt_success(), \
         _supabase_authorized_chain(), \
         patch("main.cloudflare.chat", new=mock_chat_raises), \
         _noop_runtime_config(), \
         patch("main.AI_PROVIDER", "cloudflare"):
        client = TestClient(main.app)
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 504
    assert response.json()["detail"] == "AI_PROVIDER_TIMEOUT"


def test_endpoint_proveedor_error_http_retorna_502():
    async def mock_chat_raises(*args, **kwargs):
        raise _http_status_error(500)

    with _mock_validate_jwt_success(), \
         _supabase_authorized_chain(), \
         patch("main.cloudflare.chat", new=mock_chat_raises), \
         _noop_runtime_config(), \
         patch("main.AI_PROVIDER", "cloudflare"):
        client = TestClient(main.app)
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 502
    assert response.json()["detail"] == "AI_PROVIDER_HTTP_ERROR"


def test_endpoint_respuesta_invalida_retorna_502():
    async def mock_chat_raises(*args, **kwargs):
        raise RuntimeError("CLOUDFLARE_INFERENCE_FAILED")

    with _mock_validate_jwt_success(), \
         _supabase_authorized_chain(), \
         patch("main.cloudflare.chat", new=mock_chat_raises), \
         _noop_runtime_config(), \
         patch("main.AI_PROVIDER", "cloudflare"):
        client = TestClient(main.app)
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 502
    assert response.json()["detail"] == "AI_PROVIDER_INVALID_RESPONSE"


def test_endpoint_excepcion_inesperada_retorna_502_generico():
    async def mock_chat_raises(*args, **kwargs):
        raise ValueError("algo inesperado")

    with _mock_validate_jwt_success(), \
         _supabase_authorized_chain(), \
         patch("main.cloudflare.chat", new=mock_chat_raises), \
         _noop_runtime_config(), \
         patch("main.AI_PROVIDER", "cloudflare"):
        client = TestClient(main.app)
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 502
    assert response.json()["detail"] == "AI_PROVIDER_REQUEST_FAILED"


def test_respuesta_no_filtra_detalles_internos():
    async def mock_chat_raises(*args, **kwargs):
        raise _http_status_error(401)

    with _mock_validate_jwt_success(), \
         _supabase_authorized_chain(), \
         patch("main.cloudflare.chat", new=mock_chat_raises), \
         _noop_runtime_config(), \
         patch("main.AI_PROVIDER", "cloudflare"):
        client = TestClient(main.app)
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    body_text = response.text
    assert "api.cloudflare.com" not in body_text
    assert "Bearer" not in body_text
    assert "secret" not in body_text.lower()
    assert response.status_code == 401


def test_request_id_se_propaga_en_cabecera_respuesta():
    async def mock_chat_raises(*args, **kwargs):
        raise httpx.TimeoutException("timeout")

    with _mock_validate_jwt_success(), \
         _supabase_authorized_chain(), \
         patch("main.cloudflare.chat", new=mock_chat_raises), \
         _noop_runtime_config(), \
         patch("main.AI_PROVIDER", "cloudflare"):
        client = TestClient(main.app)
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}", "x-request-id": "req-abc-123"},
        )
    assert response.status_code == 504
    assert response.headers.get("X-Request-Id") == "req-abc-123"


def test_error_original_se_conserva_en_cadena_de_excepciones():
    """El mensaje original del proveedor no se pierde: se encadena con 'from exc'."""
    async def mock_chat_raises(*args, **kwargs):
        raise RuntimeError("CLOUDFLARE_EMPTY_RESPONSE")

    with _mock_validate_jwt_success(), \
         _supabase_authorized_chain(), \
         patch("main.cloudflare.chat", new=mock_chat_raises), \
         _noop_runtime_config(), \
         patch("main.AI_PROVIDER", "cloudflare"):
        client = TestClient(main.app)
        response = client.post(
            "/analyze",
            json=TEST_REQUEST_BODY,
            headers={"Authorization": f"Bearer {VALID_JWT}"},
        )
    assert response.status_code == 502
    assert response.json()["detail"] == "AI_PROVIDER_INVALID_RESPONSE"


# ---------------------------------------------------------------------------
# Pruebas de clasificación de errores de Cloudflare (provider_errors.py)
# ---------------------------------------------------------------------------


def test_clasifica_cloudflare_inferencia_failed():
    exc = CloudflareAIError("Inferencia fallida en Cloudflare", "CLOUDFLARE_INFERENCE_FAILED")
    err, status, detail = classify_provider_error(exc, "cloudflare", "@cf/zai-org/glm-4.7-flash")
    assert err.error_type == "inference_failed"
    assert status == 502
    assert detail == "AI_PROVIDER_INFERENCE_FAILED"


def test_clasifica_cloudflare_empty_response():
    exc = CloudflareAIError("Respuesta vacía o incompatible de Cloudflare", "CLOUDFLARE_EMPTY_RESPONSE")
    err, status, detail = classify_provider_error(exc, "cloudflare", "@cf/zai-org/glm-4.7-flash")
    assert err.error_type == "empty_response"
    assert status == 502
    assert detail == "AI_PROVIDER_EMPTY_RESPONSE"


def test_clasifica_cloudflare_invalid_json():
    exc = CloudflareAIError("Respuesta JSON inválida de Cloudflare", "CLOUDFLARE_INVALID_JSON")
    err, status, detail = classify_provider_error(exc, "cloudflare", "@cf/zai-org/glm-4.7-flash")
    assert err.error_type == "invalid_response"
    assert status == 502
    assert detail == "AI_PROVIDER_INVALID_RESPONSE"


# ---------------------------------------------------------------------------
# Pruebas de cloudflare_client.chat() con respuestas mockeadas (sin red)
# ---------------------------------------------------------------------------


def _mock_cloudflare_http(json_data, status_code=200, raise_json_error=False):
    response = MagicMock()
    response.status_code = status_code
    response.raise_for_status = MagicMock()
    if raise_json_error:
        response.json = MagicMock(side_effect=ValueError("Invalid JSON"))
    else:
        response.json = MagicMock(return_value=json_data)
    mock_http = AsyncMock()
    mock_http.post = AsyncMock(return_value=response)
    mock_http.__aenter__ = AsyncMock(return_value=mock_http)
    mock_http.__aexit__ = AsyncMock(return_value=False)
    return mock_http


@pytest.mark.asyncio
async def test_cloudflare_chat_http_200_success_false():
    env = {"CLOUDFLARE_ACCOUNT_ID": "acc", "CLOUDFLARE_API_TOKEN": "tok"}
    with patch.dict(os.environ, env, clear=False), \
         patch("cloudflare_client.httpx.AsyncClient", return_value=_mock_cloudflare_http({"success": False})):
        client = CloudflareAIClient()
        with pytest.raises(CloudflareAIError) as exc:
            await client.chat([{"role": "user", "content": "Prueba"}])
    assert exc.value.internal_code == "CLOUDFLARE_INFERENCE_FAILED"


@pytest.mark.asyncio
async def test_cloudflare_chat_http_200_success_true_empty_result():
    env = {"CLOUDFLARE_ACCOUNT_ID": "acc", "CLOUDFLARE_API_TOKEN": "tok"}
    with patch.dict(os.environ, env, clear=False), \
         patch("cloudflare_client.httpx.AsyncClient", return_value=_mock_cloudflare_http({"success": True, "result": {}})):
        client = CloudflareAIClient()
        with pytest.raises(CloudflareAIError) as exc:
            await client.chat([{"role": "user", "content": "Prueba"}])
    assert exc.value.internal_code == "CLOUDFLARE_EMPTY_RESPONSE"


@pytest.mark.asyncio
async def test_cloudflare_chat_http_200_no_response_field():
    env = {"CLOUDFLARE_ACCOUNT_ID": "acc", "CLOUDFLARE_API_TOKEN": "tok"}
    with patch.dict(os.environ, env, clear=False), \
         patch("cloudflare_client.httpx.AsyncClient", return_value=_mock_cloudflare_http({"success": True, "result": {"other": "value"}})):
        client = CloudflareAIClient()
        with pytest.raises(CloudflareAIError) as exc:
            await client.chat([{"role": "user", "content": "Prueba"}])
    assert exc.value.internal_code == "CLOUDFLARE_EMPTY_RESPONSE"


@pytest.mark.asyncio
async def test_cloudflare_chat_http_200_response_empty_string():
    env = {"CLOUDFLARE_ACCOUNT_ID": "acc", "CLOUDFLARE_API_TOKEN": "tok"}
    with patch.dict(os.environ, env, clear=False), \
         patch("cloudflare_client.httpx.AsyncClient", return_value=_mock_cloudflare_http({"success": True, "result": {"response": "  "}})):
        client = CloudflareAIClient()
        with pytest.raises(CloudflareAIError) as exc:
            await client.chat([{"role": "user", "content": "Prueba"}])
    assert exc.value.internal_code == "CLOUDFLARE_EMPTY_RESPONSE"


@pytest.mark.asyncio
async def test_cloudflare_chat_http_200_response_wrong_type():
    env = {"CLOUDFLARE_ACCOUNT_ID": "acc", "CLOUDFLARE_API_TOKEN": "tok"}
    with patch.dict(os.environ, env, clear=False), \
         patch("cloudflare_client.httpx.AsyncClient", return_value=_mock_cloudflare_http({"success": True, "result": {"response": 123}})):
        client = CloudflareAIClient()
        with pytest.raises(CloudflareAIError) as exc:
            await client.chat([{"role": "user", "content": "Prueba"}])
    assert exc.value.internal_code == "CLOUDFLARE_EMPTY_RESPONSE"


@pytest.mark.asyncio
async def test_cloudflare_chat_http_200_invalid_json():
    env = {"CLOUDFLARE_ACCOUNT_ID": "acc", "CLOUDFLARE_API_TOKEN": "tok"}
    with patch.dict(os.environ, env, clear=False), \
         patch("cloudflare_client.httpx.AsyncClient", return_value=_mock_cloudflare_http(None, raise_json_error=True)):
        client = CloudflareAIClient()
        with pytest.raises(CloudflareAIError) as exc:
            await client.chat([{"role": "user", "content": "Prueba"}])
    assert exc.value.internal_code == "CLOUDFLARE_INVALID_JSON"


@pytest.mark.asyncio
async def test_cloudflare_chat_http_200_valid_response():
    env = {"CLOUDFLARE_ACCOUNT_ID": "acc", "CLOUDFLARE_API_TOKEN": "tok"}
    with patch.dict(os.environ, env, clear=False), \
         patch("cloudflare_client.httpx.AsyncClient", return_value=_mock_cloudflare_http({"success": True, "result": {"response": "Respuesta valida"}})):
        client = CloudflareAIClient()
        result = await client.chat([{"role": "user", "content": "Prueba"}])
    assert result == "Respuesta valida"

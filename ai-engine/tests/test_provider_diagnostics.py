from __future__ import annotations
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import pytest
import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient
import provider_diagnostics as diagnostics
class FakeResponse:
    def __init__(self, status_code: int, payload=None):
        self.status_code = status_code
        self._payload = payload if payload is not None else {}
    def json(self):
        return self._payload
class FakeAsyncClient:
    calls = []
    failure = None
    def __init__(self, *args, **kwargs):
        self.args = args
        self.kwargs = kwargs
    async def __aenter__(self):
        return self
    async def __aexit__(self, exc_type, exc, tb):
        return False
    async def get(self, url, headers=None):
        type(self).calls.append(("GET", url, headers))
        if type(self).failure:
            raise type(self).failure
        return FakeResponse(200)
    async def post(self, url, data=None, headers=None):
        type(self).calls.append(("POST", url, data, headers))
        if type(self).failure:
            raise type(self).failure
        return FakeResponse(200, {"access_token": "FAKE_OAUTH_TOKEN"})
@pytest.fixture
def diagnostic_client(monkeypatch):
    app = FastAPI()
    app.include_router(diagnostics.router)
    monkeypatch.setenv("PROVIDER_DIAGNOSTICS_TOKEN", "TEST_DIAGNOSTIC_TOKEN")
    monkeypatch.setenv("GETPROSPECT_API_KEY", "FAKE_GETPROSPECT_KEY")
    monkeypatch.setenv("APOLLO_API_KEY", "FAKE_APOLLO_KEY")
    monkeypatch.setenv("SNOV_API_USER_ID", "FAKE_SNOV_USER")
    monkeypatch.setenv("SNOV_API_SECRET", "FAKE_SNOV_SECRET")
    FakeAsyncClient.calls = []
    FakeAsyncClient.failure = None
    diagnostics._REQUEST_TIMES.clear()
    monkeypatch.setattr(
        diagnostics.httpx,
        "AsyncClient",
        FakeAsyncClient,
    )
    with TestClient(app) as client:
        yield client
def test_missing_diagnostic_token_rejected_before_provider_calls(
    diagnostic_client,
    monkeypatch,
):
    monkeypatch.delenv("PROVIDER_DIAGNOSTICS_TOKEN")
    response = diagnostic_client.post("/internal/provider-diagnostics")
    assert response.status_code == 503
    assert response.json()["detail"] == "PROVIDER_DIAGNOSTICS_NOT_CONFIGURED"
    assert FakeAsyncClient.calls == []
def test_invalid_diagnostic_token_rejected_before_provider_calls(
    diagnostic_client,
):
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={"X-Provider-Diagnostics-Token": "WRONG_TOKEN"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "PROVIDER_DIAGNOSTICS_UNAUTHORIZED"
    assert FakeAsyncClient.calls == []
def test_success_checks_only_fixed_provider_endpoints(diagnostic_client):
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={
            "X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "completed"
    assert body["searches_performed"] is False
    assert body["enrichment_performed"] is False
    assert body["providers"]["getprospect"]["status"] == "authenticated"
    assert body["providers"]["apollo"]["status"] == "authenticated"
    assert body["providers"]["snov"]["status"] == "authenticated"
    called_urls = [call[1] for call in FakeAsyncClient.calls]
    assert called_urls.count(
        "https://api.getprospect.com/v2/me"
    ) == 1
    assert called_urls.count(
        "https://api.getprospect.com/v2/credits"
    ) == 1
    assert called_urls.count(
        "https://api.getprospect.com/v2/rate-limits"
    ) == 1
    assert called_urls.count(
        "https://api.apollo.io/api/v1/users/api_profile"
    ) == 1
    assert called_urls.count(
        "https://api.snov.io/v1/oauth/access_token"
    ) == 1
    assert len(FakeAsyncClient.calls) == 5
    serialized = response.text
    for secret in (
        "TEST_DIAGNOSTIC_TOKEN",
        "FAKE_GETPROSPECT_KEY",
        "FAKE_APOLLO_KEY",
        "FAKE_SNOV_USER",
        "FAKE_SNOV_SECRET",
        "FAKE_OAUTH_TOKEN",
    ):
        assert secret not in serialized
def test_unexpected_provider_errors_are_sanitized(diagnostic_client):
    FakeAsyncClient.failure = RuntimeError(
        "INTERNAL_ERROR_WITH_SECRET_FAKE_SECRET"
    )
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={
            "X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["providers"]["getprospect"]["status"] == (
        "partial_or_unavailable"
    )
    assert body["providers"]["apollo"]["status"] == "provider_error"
    assert body["providers"]["snov"]["status"] == "provider_error"
    assert "INTERNAL_ERROR_WITH_SECRET" not in response.text
    assert "FAKE_SECRET" not in response.text
def test_empty_provider_credentials_are_not_configured(
    diagnostic_client,
    monkeypatch,
):
    monkeypatch.setenv("GETPROSPECT_API_KEY", "   ")
    monkeypatch.setenv("APOLLO_API_KEY", "")
    monkeypatch.setenv("SNOV_API_USER_ID", "FAKE_SNOV_USER")
    monkeypatch.setenv("SNOV_API_SECRET", "   ")
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={
            "X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["providers"]["getprospect"]["status"] == "not_configured"
    assert body["providers"]["apollo"]["status"] == "not_configured"
    assert body["providers"]["snov"]["status"] == "not_configured"
    assert FakeAsyncClient.calls == []
def test_rate_limit_blocks_sixth_request(diagnostic_client):
    for _ in range(5):
        response = diagnostic_client.post(
            "/internal/provider-diagnostics",
            headers={
                "X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"
            },
        )
        assert response.status_code == 200
    calls_after_five = len(FakeAsyncClient.calls)
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={
            "X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"
        },
    )
    assert response.status_code == 429
    assert response.json()["detail"] == (
        "PROVIDER_DIAGNOSTICS_RATE_LIMIT_EXCEEDED"
    )
    assert len(FakeAsyncClient.calls) == calls_after_five
# --- Pruebas adicionales de seguridad y errores ---
def test_http_401_403_and_429_are_classified_correctly(
    diagnostic_client,
    monkeypatch,
):
    async def fake_get(self, url, headers=None):
        status_by_url = {
            diagnostics.GETPROSPECT_URLS["me"]: 401,
            diagnostics.GETPROSPECT_URLS["credits"]: 403,
            diagnostics.GETPROSPECT_URLS["rate_limits"]: 429,
            diagnostics.APOLLO_PROFILE_URL: 403,
        }
        return FakeResponse(status_by_url[url])
    async def fake_post(self, url, data=None, headers=None):
        return FakeResponse(429)
    monkeypatch.setattr(FakeAsyncClient, "get", fake_get)
    monkeypatch.setattr(FakeAsyncClient, "post", fake_post)
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={"X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"},
    )
    assert response.status_code == 200
    providers = response.json()["providers"]
    assert providers["getprospect"]["checks"]["me"]["status"] == "invalid_credentials"
    assert providers["getprospect"]["checks"]["credits"]["status"] == "restricted_or_forbidden"
    assert providers["getprospect"]["checks"]["rate_limits"]["status"] == "rate_limited"
    assert providers["apollo"]["status"] == "restricted_or_forbidden"
    assert providers["snov"]["status"] == "rate_limited"
def test_timeout_and_connection_errors_are_sanitized(
    diagnostic_client,
    monkeypatch,
):
    async def fake_get(self, url, headers=None):
        if url == diagnostics.APOLLO_PROFILE_URL:
            raise httpx.RequestError("CONNECTION_SECRET")
        raise httpx.TimeoutException("TIMEOUT_SECRET")
    async def fake_post(self, url, data=None, headers=None):
        raise httpx.TimeoutException("SNOV_TIMEOUT_SECRET")
    monkeypatch.setattr(FakeAsyncClient, "get", fake_get)
    monkeypatch.setattr(FakeAsyncClient, "post", fake_post)
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={"X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"},
    )
    assert response.status_code == 200
    providers = response.json()["providers"]
    assert providers["getprospect"]["status"] == "partial_or_unavailable"
    assert all(
        item["status"] == "timeout"
        for item in providers["getprospect"]["checks"].values()
    )
    assert providers["apollo"]["status"] == "connection_error"
    assert providers["snov"]["status"] == "timeout"
    for secret in (
        "CONNECTION_SECRET",
        "TIMEOUT_SECRET",
        "SNOV_TIMEOUT_SECRET",
    ):
        assert secret not in response.text
@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"access_token": ""},
        {"access_token": None},
        [],
        "invalid",
    ],
)
def test_snov_invalid_oauth_responses_are_rejected(
    diagnostic_client,
    monkeypatch,
    payload,
):
    async def fake_post(self, url, data=None, headers=None):
        return FakeResponse(200, payload)
    monkeypatch.setattr(FakeAsyncClient, "post", fake_post)
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={"X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"},
    )
    assert response.status_code == 200
    assert response.json()["providers"]["snov"]["status"] == "invalid_response"
def test_snov_malformed_json_is_sanitized(
    diagnostic_client,
    monkeypatch,
):
    class InvalidJsonResponse:
        status_code = 200
        def json(self):
            raise ValueError("MALFORMED_RESPONSE_SECRET")
    async def fake_post(self, url, data=None, headers=None):
        return InvalidJsonResponse()
    monkeypatch.setattr(FakeAsyncClient, "post", fake_post)
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={"X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"},
    )
    assert response.status_code == 200
    assert response.json()["providers"]["snov"]["status"] == "invalid_response"
    assert "MALFORMED_RESPONSE_SECRET" not in response.text
def test_http_client_disables_redirects(
    diagnostic_client,
    monkeypatch,
):
    captured = {}
    original_init = FakeAsyncClient.__init__
    def capture_init(self, *args, **kwargs):
        captured.update(kwargs)
        original_init(self, *args, **kwargs)
    monkeypatch.setattr(FakeAsyncClient, "__init__", capture_init)
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={"X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"},
    )
    assert response.status_code == 200
    assert captured.get("follow_redirects") is False
    assert captured.get("timeout") == diagnostics._TIMEOUT
def test_credentials_are_sent_only_to_fixed_official_endpoints(
    diagnostic_client,
):
    response = diagnostic_client.post(
        "/internal/provider-diagnostics",
        headers={"X-Provider-Diagnostics-Token": "TEST_DIAGNOSTIC_TOKEN"},
    )
    assert response.status_code == 200
    allowed_urls = (
        set(diagnostics.GETPROSPECT_URLS.values())
        | {
            diagnostics.APOLLO_PROFILE_URL,
            diagnostics.SNOV_TOKEN_URL,
        }
    )
    for call in FakeAsyncClient.calls:
        method, url = call[0], call[1]
        assert url in allowed_urls
        if url in diagnostics.GETPROSPECT_URLS.values():
            assert method == "GET"
            assert call[2] == {"x-api-key": "FAKE_GETPROSPECT_KEY"}
        elif url == diagnostics.APOLLO_PROFILE_URL:
            assert method == "GET"
            assert call[2] == {"x-api-key": "FAKE_APOLLO_KEY"}
        elif url == diagnostics.SNOV_TOKEN_URL:
            assert method == "POST"
            assert call[2] == {
                "grant_type": "client_credentials",
                "client_id": "FAKE_SNOV_USER",
                "client_secret": "FAKE_SNOV_SECRET",
            }


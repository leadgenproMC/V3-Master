import asyncio
from unittest.mock import AsyncMock, MagicMock
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
import main
from tavily_client import TavilyClient as RealTavilyClient
VALID_USER_ID = "12345678-1234-1234-1234-123456789012"
VALID_WORKSPACE_ID = "12345678-1234-1234-1234-123456789012"
REQUEST_BODY = {
    "workspace_id": VALID_WORKSPACE_ID,
    "company_name": "Example Company",
    "website": "example.com",
}
@pytest.fixture
def configured_client(monkeypatch):
    monkeypatch.setattr(
        main,
        '_PUBLIC_EMAIL_SEARCH_RATE_LIMITER',
        main.InMemoryPublicEmailRateLimiter(10, 3600),
    )
    monkeypatch.setattr(main, "_validate_runtime_configuration", lambda: None)
    monkeypatch.setattr(
        main,
        "_validate_supabase_jwt",
        AsyncMock(return_value=({}, VALID_USER_ID)),
    )
    monkeypatch.setattr(
        main,
        "_get_workspace",
        AsyncMock(return_value={"organization_id": VALID_WORKSPACE_ID}),
    )
    monkeypatch.setattr(
        main,
        "_get_workspace_member_role",
        AsyncMock(return_value="member"),
    )
    monkeypatch.setattr(
        main,
        "_get_organization_member",
        AsyncMock(return_value={"role": "member"}),
    )
    monkeypatch.setattr(
        main,
        "_check_public_email_search_entitlement",
        AsyncMock(return_value=None),
    )
    with TestClient(main.app) as test_client:
        yield test_client
@pytest.mark.parametrize(
    ("failure_stage", "expected_status"),
    [
        ("invalid_jwt", 401),
        ("workspace_missing", 403),
        ("workspace_membership_missing", 403),
        ("organization_membership_missing", 403),
        ("entitlement_denied", 403),
    ],
)
def test_public_email_search_never_starts_before_authorization(
    configured_client,
    monkeypatch,
    failure_stage,
    expected_status,
):
    tavily_constructor = MagicMock()
    monkeypatch.setattr(main, "TavilyClient", tavily_constructor)
    if failure_stage == "invalid_jwt":
        monkeypatch.setattr(
            main,
            "_validate_supabase_jwt",
            AsyncMock(return_value=({}, None)),
        )
    elif failure_stage == "workspace_missing":
        monkeypatch.setattr(
            main,
            "_get_workspace",
            AsyncMock(return_value=None),
        )
    elif failure_stage == "workspace_membership_missing":
        monkeypatch.setattr(
            main,
            "_get_workspace_member_role",
            AsyncMock(return_value=None),
        )
    elif failure_stage == "organization_membership_missing":
        monkeypatch.setattr(
            main,
            "_get_organization_member",
            AsyncMock(return_value=None),
        )
    elif failure_stage == "entitlement_denied":
        monkeypatch.setattr(
            main,
            "_check_public_email_search_entitlement",
            AsyncMock(
                side_effect=HTTPException(
                    status_code=403,
                    detail="AI_FEATURE_NOT_ENABLED",
                )
            ),
        )
    response = configured_client.post(
        "/find-public-email",
        json=REQUEST_BODY,
        headers={"Authorization": "Bearer test-token"},
    )
    assert response.status_code == expected_status
    tavily_constructor.assert_not_called()
def test_public_email_search_requires_bearer_token(
    configured_client,
    monkeypatch,
):
    tavily_constructor = MagicMock()
    monkeypatch.setattr(main, "TavilyClient", tavily_constructor)
    response = configured_client.post(
        "/find-public-email",
        json=REQUEST_BODY,
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "AI_AUTH_REQUIRED"
    tavily_constructor.assert_not_called()
def test_public_email_search_returns_not_found_without_model_generation(
    configured_client,
    monkeypatch,
):
    fake_tavily = MagicMock()
    fake_tavily.is_configured = True
    fake_tavily.search_public_emails = AsyncMock(return_value=[])
    tavily_constructor = MagicMock(return_value=fake_tavily)
    tavily_constructor.normalize_website = MagicMock(
        side_effect=RealTavilyClient.normalize_website
    )
    monkeypatch.setattr(main, "TavilyClient", tavily_constructor)
    response = configured_client.post(
        "/find-public-email",
        json=REQUEST_BODY,
        headers={"Authorization": "Bearer test-token"},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "not_found"
    assert response.json()["email"] is None
    assert response.json()["source_url"] is None
    tavily_constructor.assert_called_once()
    fake_tavily.search_public_emails.assert_awaited_once_with(
        company_name="Example Company",
        website="https://example.com",
    )
def test_public_email_search_rejects_invalid_website_before_tavily(
    configured_client,
    monkeypatch,
):
    tavily_constructor = MagicMock()
    tavily_constructor.normalize_website = MagicMock(
        side_effect=RealTavilyClient.normalize_website
    )
    monkeypatch.setattr(main, "TavilyClient", tavily_constructor)
    body = {
        **REQUEST_BODY,
        "website": "javascript:alert(1)",
    }
    response = configured_client.post(
        "/find-public-email",
        json=body,
        headers={"Authorization": "Bearer test-token"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "INVALID_WEBSITE_URL"
    tavily_constructor.assert_not_called()
def test_public_email_search_enforces_ten_request_limit(
    configured_client,
    monkeypatch,
):
    fake_tavily = MagicMock()
    fake_tavily.is_configured = True
    fake_tavily.search_public_emails = AsyncMock(return_value=[])
    tavily_constructor = MagicMock(return_value=fake_tavily)
    tavily_constructor.normalize_website = MagicMock(
        side_effect=RealTavilyClient.normalize_website
    )
    monkeypatch.setattr(main, "TavilyClient", tavily_constructor)
    for _ in range(10):
        response = configured_client.post(
            "/find-public-email",
            json=REQUEST_BODY,
            headers={"Authorization": "Bearer test-token"},
        )
        assert response.status_code == 200
    response = configured_client.post(
        "/find-public-email",
        json=REQUEST_BODY,
        headers={"Authorization": "Bearer test-token"},
    )
    assert response.status_code == 429
    assert response.json()["detail"] == "PUBLIC_EMAIL_SEARCH_RATE_LIMIT_EXCEEDED"
    assert int(response.headers["Retry-After"]) > 0
    assert fake_tavily.search_public_emails.await_count == 10
def test_rate_limiter_isolates_users_and_workspaces():
    import asyncio
    limiter = main.InMemoryPublicEmailRateLimiter(1, 3600)
    async def scenario():
        await limiter.consume("user-a", "workspace-a")
        with pytest.raises(HTTPException) as exc:
            await limiter.consume("user-a", "workspace-a")
        assert exc.value.status_code == 429
        await limiter.consume("user-b", "workspace-a")
        await limiter.consume("user-a", "workspace-b")
    asyncio.run(scenario())
def test_rate_limiter_resets_after_window():
    import asyncio
    limiter = main.InMemoryPublicEmailRateLimiter(1, 60)
    clock = [100.0]
    limiter._clock = lambda: clock[0]
    async def scenario():
        await limiter.consume("user-a", "workspace-a")
        with pytest.raises(HTTPException):
            await limiter.consume("user-a", "workspace-a")
        clock[0] = 160.0
        await limiter.consume("user-a", "workspace-a")
    asyncio.run(scenario())
def test_rate_limiter_handles_concurrent_requests():
    import asyncio
    limiter = main.InMemoryPublicEmailRateLimiter(10, 3600)
    async def attempt():
        try:
            await limiter.consume("user-a", "workspace-a")
            return True
        except HTTPException as exc:
            assert exc.status_code == 429
            return False
    async def scenario():
        return await asyncio.gather(*(attempt() for _ in range(20)))
    results = asyncio.run(scenario())
    assert sum(results) == 10
@pytest.mark.parametrize(
    "missing_feature",
    ["ai.generate", "markets.research"],
)
def test_public_email_search_requires_both_entitlements(
    monkeypatch,
    missing_feature,
):
    async def run_check():
        monkeypatch.setattr(
            main,
            "_get_workspace_billing",
            AsyncMock(
                return_value={
                    "plan": "free",
                    "subscription_status": None,
                }
            ),
        )
        monkeypatch.setitem(
            main.PLAN_FEATURE_MAP,
            "free",
            [
                feature
                for feature in ["ai.generate", "markets.research"]
                if feature != missing_feature
            ],
        )
        with pytest.raises(HTTPException) as exc_info:
            await main._check_public_email_search_entitlement(
                "test-token",
                VALID_WORKSPACE_ID,
            )
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail == "PUBLIC_EMAIL_SEARCH_FEATURE_NOT_ENABLED"
    asyncio.run(run_check())
def test_public_email_search_allows_free_plan_with_both_entitlements(
    monkeypatch,
):
    async def run_check():
        billing_lookup = AsyncMock(
            return_value={
                "plan": "free",
                "subscription_status": None,
            }
        )
        monkeypatch.setattr(main, "_get_workspace_billing", billing_lookup)
        await main._check_public_email_search_entitlement(
            "test-token",
            VALID_WORKSPACE_ID,
        )
        billing_lookup.assert_awaited_once_with(
            "test-token",
            VALID_WORKSPACE_ID,
        )
    asyncio.run(run_check())

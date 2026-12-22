from __future__ import annotations
import asyncio
import hmac
import os
import time
from collections import deque
from typing import Any
import httpx
from fastapi import APIRouter, Header, HTTPException
router = APIRouter()
_WINDOW_SECONDS = 60
_MAX_REQUESTS = 5
_REQUEST_TIMES: deque[float] = deque()
_RATE_LOCK = asyncio.Lock()
_TIMEOUT = 8.0
GETPROSPECT_URLS = {
    "me": "https://api.getprospect.com/v2/me",
    "credits": "https://api.getprospect.com/v2/credits",
    "rate_limits": "https://api.getprospect.com/v2/rate-limits",
}
APOLLO_PROFILE_URL = "https://api.apollo.io/api/v1/users/api_profile"
SNOV_TOKEN_URL = "https://api.snov.io/v1/oauth/access_token"
def _configured(value: str | None) -> bool:
    return isinstance(value, str) and bool(value.strip())
def _classify_status(status_code: int) -> str:
    if 200 <= status_code < 300:
        return "authenticated"
    if status_code == 401:
        return "invalid_credentials"
    if status_code == 403:
        return "restricted_or_forbidden"
    if status_code == 429:
        return "rate_limited"
    return "unavailable"
async def _allow_request() -> None:
    async with _RATE_LOCK:
        now = time.monotonic()
        while _REQUEST_TIMES and now - _REQUEST_TIMES[0] >= _WINDOW_SECONDS:
            _REQUEST_TIMES.popleft()
        if len(_REQUEST_TIMES) >= _MAX_REQUESTS:
            raise HTTPException(
                status_code=429,
                detail="PROVIDER_DIAGNOSTICS_RATE_LIMIT_EXCEEDED",
            )
        _REQUEST_TIMES.append(now)
async def _getprospect_check(
    client: httpx.AsyncClient,
    api_key: str | None,
) -> dict[str, Any]:
    if not _configured(api_key):
        return {"status": "not_configured"}
    results: dict[str, Any] = {}
    for name, url in GETPROSPECT_URLS.items():
        try:
            response = await client.get(
                url,
                headers={"x-api-key": api_key},
            )
            results[name] = {
                "status": _classify_status(response.status_code),
                "http_status": response.status_code,
            }
        except httpx.TimeoutException:
            results[name] = {"status": "timeout"}
        except httpx.RequestError:
            results[name] = {"status": "connection_error"}
        except Exception:
            results[name] = {"status": "provider_error"}
    return {
        "status": (
            "authenticated"
            if all(
                item["status"] == "authenticated"
                for item in results.values()
            )
            else "partial_or_unavailable"
        ),
        "checks": results,
    }
async def _apollo_check(
    client: httpx.AsyncClient,
    api_key: str | None,
) -> dict[str, Any]:
    if not _configured(api_key):
        return {"status": "not_configured"}
    try:
        response = await client.get(
            APOLLO_PROFILE_URL,
            headers={"x-api-key": api_key},
        )
        return {
            "status": _classify_status(response.status_code),
            "http_status": response.status_code,
        }
    except httpx.TimeoutException:
        return {"status": "timeout"}
    except httpx.RequestError:
        return {"status": "connection_error"}
    except Exception:
        return {"status": "provider_error"}
async def _snov_check(
    client: httpx.AsyncClient,
    user_id: str | None,
    secret: str | None,
) -> dict[str, Any]:
    if not _configured(user_id) or not _configured(secret):
        return {"status": "not_configured"}
    try:
        response = await client.post(
            SNOV_TOKEN_URL,
            data={
                "grant_type": "client_credentials",
                "client_id": user_id,
                "client_secret": secret,
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        if response.status_code != 200:
            return {
                "status": _classify_status(response.status_code),
                "http_status": response.status_code,
            }
        payload = response.json()
        token = (
            payload.get("access_token")
            if isinstance(payload, dict)
            else None
        )
        if isinstance(token, str) and token.strip():
            # El token solo se valida en memoria y nunca se devuelve.
            return {"status": "authenticated"}
        return {"status": "invalid_response"}
    except httpx.TimeoutException:
        return {"status": "timeout"}
    except httpx.RequestError:
        return {"status": "connection_error"}
    except ValueError:
        return {"status": "invalid_response"}
    except Exception:
        return {"status": "provider_error"}
@router.post("/internal/provider-diagnostics")
async def provider_diagnostics(
    diagnostics_token: str | None = Header(
        default=None,
        alias="X-Provider-Diagnostics-Token",
    ),
) -> dict[str, Any]:
    expected_token = os.getenv("PROVIDER_DIAGNOSTICS_TOKEN", "")
    if not _configured(expected_token):
        raise HTTPException(
            status_code=503,
            detail="PROVIDER_DIAGNOSTICS_NOT_CONFIGURED",
        )
    if (
        not _configured(diagnostics_token)
        or not hmac.compare_digest(diagnostics_token, expected_token)
    ):
        raise HTTPException(
            status_code=401,
            detail="PROVIDER_DIAGNOSTICS_UNAUTHORIZED",
        )
    await _allow_request()
    try:
        async with httpx.AsyncClient(
            timeout=_TIMEOUT,
            follow_redirects=False,
        ) as client:
            getprospect, apollo, snov = await asyncio.gather(
                _getprospect_check(
                    client,
                    os.getenv("GETPROSPECT_API_KEY"),
                ),
                _apollo_check(
                    client,
                    os.getenv("APOLLO_API_KEY"),
                ),
                _snov_check(
                    client,
                    os.getenv("SNOV_API_USER_ID"),
                    os.getenv("SNOV_API_SECRET"),
                ),
            )
    except Exception:
        # No se devuelve informaci?n interna del cliente HTTP.
        raise HTTPException(
            status_code=502,
            detail="PROVIDER_DIAGNOSTICS_TRANSPORT_ERROR",
        ) from None
    return {
        "status": "completed",
        "providers": {
            "getprospect": getprospect,
            "apollo": apollo,
            "snov": snov,
        },
        "operations_performed": [
            "account_authentication_checks",
            "oauth_token_validation",
        ],
        "searches_performed": False,
        "enrichment_performed": False,
    }

from __future__ import annotations

import httpx
from typing import Optional, Tuple

from cloudflare_client import CloudflareAIError


class AIProviderError(Exception):
    """Error estructurado de un proveedor de IA, sin exponer secretos ni credenciales.

    Atributos:
        provider: nombre del proveedor (cloudflare u ollama).
        model: modelo efectivo utilizado.
        error_type: categoria de error (auth, rate_limit, timeout, http, connection,
            invalid_response, configuration, internal).
        http_status: codigo HTTP devuelto por el proveedor, si corresponde.
        duration_ms: duracion de la solicitud al proveedor en milisegundos.
    """

    def __init__(
        self,
        message: str,
        provider: str,
        model: str,
        error_type: str,
        http_status: Optional[int] = None,
        duration_ms: Optional[float] = None,
    ) -> None:
        super().__init__(message)
        self.provider = provider
        self.model = model
        self.error_type = error_type
        self.http_status = http_status
        self.duration_ms = duration_ms


def classify_provider_error(
    exc: BaseException,
    provider: str,
    model: str,
    duration_ms: Optional[float] = None,
) -> Tuple[AIProviderError, int, str]:
    """Clasifica una excepción proveniente de un proveedor de IA.

    Devuelve una tupla (error_estructurado, codigo_http, codigo_detalle).

    Nunca expone tokens, claves ni valores de variables de entorno en el mensaje.
    El mensaje devuelto esta sanitizado y es seguro para registrar o devolver al cliente.
    """

    if isinstance(exc, CloudflareAIError):
        internal = exc.internal_code
        if internal == "CLOUDFLARE_INFERENCE_FAILED":
            err = AIProviderError(
                f"{provider} inference failed",
                provider,
                model,
                "inference_failed",
                duration_ms=duration_ms,
            )
            return err, 502, "AI_PROVIDER_INFERENCE_FAILED"
        if internal == "CLOUDFLARE_EMPTY_RESPONSE":
            err = AIProviderError(
                f"{provider} returned an empty or incompatible response",
                provider,
                model,
                "empty_response",
                duration_ms=duration_ms,
            )
            return err, 502, "AI_PROVIDER_EMPTY_RESPONSE"
        if internal == "CLOUDFLARE_INVALID_JSON":
            err = AIProviderError(
                f"{provider} returned invalid JSON",
                provider,
                model,
                "invalid_response",
                duration_ms=duration_ms,
            )
            return err, 502, "AI_PROVIDER_INVALID_RESPONSE"
        err = AIProviderError(
            f"{provider} error",
            provider,
            model,
            "internal",
            duration_ms=duration_ms,
        )
        return err, 502, "AI_PROVIDER_REQUEST_FAILED"

    if isinstance(exc, httpx.HTTPStatusError):
        status = exc.response.status_code
        if status == 401:
            err = AIProviderError(
                f"{provider} authentication failed",
                provider,
                model,
                "auth",
                http_status=status,
                duration_ms=duration_ms,
            )
            return err, 401, "AI_PROVIDER_AUTH_FAILED"
        if status == 429:
            err = AIProviderError(
                f"{provider} rate limited",
                provider,
                model,
                "rate_limit",
                http_status=status,
                duration_ms=duration_ms,
            )
            return err, 429, "AI_PROVIDER_RATE_LIMITED"
        err = AIProviderError(
            f"{provider} returned HTTP {status}",
            provider,
            model,
            "http",
            http_status=status,
            duration_ms=duration_ms,
        )
        return err, 502, "AI_PROVIDER_HTTP_ERROR"

    if isinstance(exc, httpx.TimeoutException):
        err = AIProviderError(
            f"{provider} request timed out",
            provider,
            model,
            "timeout",
            duration_ms=duration_ms,
        )
        return err, 504, "AI_PROVIDER_TIMEOUT"

    if isinstance(exc, httpx.ConnectError):
        err = AIProviderError(
            f"{provider} connection failed",
            provider,
            model,
            "connection",
            duration_ms=duration_ms,
        )
        return err, 502, "AI_PROVIDER_CONNECTION_FAILED"

    if isinstance(exc, httpx.RequestError):
        err = AIProviderError(
            f"{provider} request error",
            provider,
            model,
            "connection",
            duration_ms=duration_ms,
        )
        return err, 502, "AI_PROVIDER_CONNECTION_FAILED"

    msg = str(exc)
    if "CLOUDFLARE_INFERENCE_FAILED" in msg or "CLOUDFLARE_EMPTY_RESPONSE" in msg:
        err = AIProviderError(
            f"{provider} returned an invalid response",
            provider,
            model,
            "invalid_response",
            duration_ms=duration_ms,
        )
        return err, 502, "AI_PROVIDER_INVALID_RESPONSE"

    if "CONFIGURATION" in msg.upper():
        err = AIProviderError(
            f"{provider} configuration error",
            provider,
            model,
            "configuration",
            duration_ms=duration_ms,
        )
        return err, 503, "AI_PROVIDER_CONFIGURATION_ERROR"

    err = AIProviderError(
        "AI provider request failed",
        provider,
        model,
        "internal",
        duration_ms=duration_ms,
    )
    return err, 502, "AI_PROVIDER_REQUEST_FAILED"

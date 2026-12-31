from __future__ import annotations
import os
from typing import Dict, List
import httpx


class CloudflareAIError(RuntimeError):
    """Error específico del adaptador Cloudflare con código interno diferenciable."""

    def __init__(self, message: str, internal_code: str) -> None:
        super().__init__(message)
        self.internal_code = internal_code


class CloudflareAIClient:
    """Cliente HTTP para Cloudflare Workers AI."""
    def __init__(self) -> None:
        self.account_id = os.getenv("CLOUDFLARE_ACCOUNT_ID", "").strip()
        self.api_token = os.getenv("CLOUDFLARE_API_TOKEN", "").strip()
        self.model = os.getenv(
            "CLOUDFLARE_AI_MODEL",
            "@cf/zai-org/glm-4.7-flash",
        ).strip()
        try:
            self.timeout = float(os.getenv("CLOUDFLARE_AI_TIMEOUT", "120"))
            self.max_completion_tokens = int(
                os.getenv("CLOUDFLARE_MAX_COMPLETION_TOKENS", "1024")
            )
        except (ValueError, TypeError):
            raise ValueError("Configuracion numerica de Cloudflare no valida")
        if self.timeout <= 0 or self.max_completion_tokens <= 0:
            raise ValueError("Timeout y limite de tokens deben ser positivos")
    def validate_configuration(self) -> None:
        if not self.account_id or not self.api_token:
            raise RuntimeError("CLOUDFLARE_CONFIGURATION_MISSING")
        if not self.model:
            raise RuntimeError("CLOUDFLARE_MODEL_MISSING")
        if self.timeout <= 0 or self.max_completion_tokens <= 0:
            raise RuntimeError("CLOUDFLARE_CONFIGURATION_INVALID")
    async def chat(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.2,
        stream: bool = False,
    ) -> str:
        if not self.account_id or not self.api_token:
            raise RuntimeError("CLOUDFLARE_CONFIGURATION_MISSING")
        if not self.model:
            raise RuntimeError("CLOUDFLARE_MODEL_MISSING")
        if stream:
            raise ValueError("Cloudflare client no admite streaming en esta interfaz")
        url = (
            "https://api.cloudflare.com/client/v4/accounts/"
            f"{self.account_id}/ai/run/{self.model}"
        )
        payload = {
            "messages": messages,
            "temperature": temperature,
            "max_tokens": self.max_completion_tokens,
            "stream": False,
            "chat_template_kwargs": {
                "enable_thinking": False
            },

        }
        headers = {
            "Authorization": f"Bearer {self.api_token}",
            "Content-Type": "application/json",
        }
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                url,
                headers=headers,
                json=payload,
            )
            response.raise_for_status()
            try:
                data = response.json()
            except ValueError:
                raise CloudflareAIError(
                    "Respuesta JSON inválida de Cloudflare",
                    "CLOUDFLARE_INVALID_JSON",
                )
        if not isinstance(data, dict) or not data.get("success", False):
            raise CloudflareAIError(
                "Inferencia fallida en Cloudflare",
                "CLOUDFLARE_INFERENCE_FAILED",
            )
        result = data.get("result") or {}
        content = result.get("response")
        if not isinstance(content, str) or not content.strip():
            raise CloudflareAIError(
                "Respuesta vacía o incompatible de Cloudflare",
                "CLOUDFLARE_EMPTY_RESPONSE",
            )
        return content

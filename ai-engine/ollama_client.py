from __future__ import annotations

import json
import os
from typing import Any, Dict, Optional

import httpx
from dotenv import load_dotenv

load_dotenv()


class OllamaClient:
    """Cliente mínimo para Ollama /api/chat con soporte opcional de Cloudflare Access."""

    def __init__(
        self,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
    ) -> None:
        self.base_url = (base_url or os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")).rstrip("/")
        self.model = model or os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b")

        cf_client_id = os.getenv("CF_ACCESS_CLIENT_ID")
        cf_client_secret = os.getenv("CF_ACCESS_CLIENT_SECRET")

        if bool(cf_client_id) != bool(cf_client_secret):
            raise ValueError("CF_ACCESS_CLIENT_ID y CF_ACCESS_CLIENT_SECRET deben configurarse ambos")

        self._headers: Dict[str, str] = {}
        if cf_client_id and cf_client_secret:
            self._headers = {
                "CF-Access-Client-Id": cf_client_id,
                "CF-Access-Client-Secret": cf_client_secret,
            }

        timeout_value = os.getenv("OLLAMA_TIMEOUT")
        if timeout_value is None:
            self.timeout = 300.0
        else:
            try:
                parsed = float(timeout_value)
            except (ValueError, TypeError):
                raise ValueError("OLLAMA_TIMEOUT debe ser un número positivo")
            if parsed <= 0:
                raise ValueError("OLLAMA_TIMEOUT debe ser un número positivo")
            self.timeout = parsed

    async def chat(
        self,
        messages: list[Dict[str, str]],
        temperature: float = 0.2,
        stream: bool = False,
    ) -> str:
        payload: Dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "stream": stream,
            "options": {"temperature": temperature},
        }

        async with httpx.AsyncClient(timeout=self.timeout, headers=self._headers) as client:
            response = await client.post(
                f"{self.base_url}/api/chat",
                json=payload,
            )
            response.raise_for_status()
            data = response.json()

        message = data.get("message", {})
        return message.get("content", "")

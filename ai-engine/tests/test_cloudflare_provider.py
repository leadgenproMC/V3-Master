import os
from unittest.mock import AsyncMock, MagicMock, patch
import pytest
from cloudflare_client import CloudflareAIClient, CloudflareAIError
def cloudflare_env(**overrides):
    values = {
        "CLOUDFLARE_ACCOUNT_ID": "account-test",
        "CLOUDFLARE_API_TOKEN": "token-test",
        "CLOUDFLARE_AI_MODEL": "@cf/zai-org/glm-4.7-flash",
        "CLOUDFLARE_AI_TIMEOUT": "30",
        "CLOUDFLARE_MAX_COMPLETION_TOKENS": "256",
    }
    values.update(overrides)
    return values
def test_cloudflare_configuration_validates():
    with patch.dict(os.environ, cloudflare_env(), clear=True):
        client = CloudflareAIClient()
        client.validate_configuration()
@pytest.mark.parametrize(
    "variable",
    ["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN"],
)
def test_cloudflare_rejects_missing_configuration(variable):
    env = cloudflare_env()
    env[variable] = ""
    with patch.dict(os.environ, env, clear=True):
        client = CloudflareAIClient()
        with pytest.raises(RuntimeError):
            client.validate_configuration()
@pytest.mark.parametrize(
    "variable,value",
    [
        ("CLOUDFLARE_AI_TIMEOUT", "invalid"),
        ("CLOUDFLARE_MAX_COMPLETION_TOKENS", "invalid"),
        ("CLOUDFLARE_AI_TIMEOUT", "0"),
        ("CLOUDFLARE_MAX_COMPLETION_TOKENS", "0"),
    ],
)
def test_cloudflare_rejects_invalid_numeric_configuration(variable, value):
    with patch.dict(
        os.environ,
        cloudflare_env(**{variable: value}),
        clear=True,
    ):
        with pytest.raises(ValueError):
            CloudflareAIClient()
@pytest.mark.asyncio
async def test_cloudflare_chat_parses_successful_response():
    response = MagicMock()
    response.raise_for_status = MagicMock()
    response.json.return_value = {
        "success": True,
        "result": {"response": "Respuesta de prueba"},
    }
    mock_http = AsyncMock()
    mock_http.post = AsyncMock(return_value=response)
    mock_http.__aenter__ = AsyncMock(return_value=mock_http)
    mock_http.__aexit__ = AsyncMock(return_value=False)
    with patch.dict(os.environ, cloudflare_env(), clear=True):
        client = CloudflareAIClient()
        with patch("cloudflare_client.httpx.AsyncClient", return_value=mock_http):
            result = await client.chat(
                [{"role": "user", "content": "Prueba"}]
            )
    assert result == "Respuesta de prueba"
    _, kwargs = mock_http.post.call_args
    assert kwargs["json"]["stream"] is False
    assert kwargs["json"]["chat_template_kwargs"]["enable_thinking"] is False
    assert kwargs["json"]["max_tokens"] == 256
    assert "max_completion_tokens" not in kwargs["json"]
    assert "clear_thinking" not in kwargs["json"]
@pytest.mark.asyncio
async def test_cloudflare_rejects_unsuccessful_response():
    response = MagicMock()
    response.raise_for_status = MagicMock()
    response.json.return_value = {"success": False}
    mock_http = AsyncMock()
    mock_http.post = AsyncMock(return_value=response)
    mock_http.__aenter__ = AsyncMock(return_value=mock_http)
    mock_http.__aexit__ = AsyncMock(return_value=False)
    with patch.dict(os.environ, cloudflare_env(), clear=True):
        client = CloudflareAIClient()
        with patch("cloudflare_client.httpx.AsyncClient", return_value=mock_http):
            with pytest.raises(CloudflareAIError) as exc:
                await client.chat([{"role": "user", "content": "Prueba"}])
        assert exc.value.internal_code == "CLOUDFLARE_INFERENCE_FAILED"


@pytest.mark.asyncio
async def test_cloudflare_rejects_empty_response():
    response = MagicMock()
    response.raise_for_status = MagicMock()
    response.json.return_value = {
        "success": True,
        "result": {"response": "  "},
    }
    mock_http = AsyncMock()
    mock_http.post = AsyncMock(return_value=response)
    mock_http.__aenter__ = AsyncMock(return_value=mock_http)
    mock_http.__aexit__ = AsyncMock(return_value=False)
    with patch.dict(os.environ, cloudflare_env(), clear=True):
        client = CloudflareAIClient()
        with patch("cloudflare_client.httpx.AsyncClient", return_value=mock_http):
            with pytest.raises(CloudflareAIError) as exc:
                await client.chat([{"role": "user", "content": "Prueba"}])
        assert exc.value.internal_code == "CLOUDFLARE_EMPTY_RESPONSE"

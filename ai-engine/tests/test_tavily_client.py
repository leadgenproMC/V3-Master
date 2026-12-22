from tavily_client import TavilyClient
def test_extract_emails_only_from_returned_source_content():
    results = [
        {
            "title": "Contact",
            "url": "https://example.com/contact",
            "content": "Contact us at sales@example.com for more information.",
        }
    ]
    found = TavilyClient.extract_emails(results)
    assert len(found) == 1
    assert found[0]["email"] == "sales@example.com"
    assert found[0]["source_url"] == "https://example.com/contact"
    assert "sales@example.com" in found[0]["evidence"]
    assert found[0]["verification_status"] == "search_result_observed"
def test_extract_emails_deduplicates_case_insensitively():
    results = [
        {
            "url": "https://example.com/a",
            "content": "sales@example.com",
        },
        {
            "url": "https://example.com/b",
            "content": "SALES@example.com",
        },
    ]
    found = TavilyClient.extract_emails(results)
    assert len(found) == 1
def test_extract_emails_ignores_invalid_urls_and_empty_content():
    results = [
        {"url": "javascript:alert(1)", "content": "bad@example.com"},
        {"url": "https://", "content": "bad@example.com"},
        {"url": "https://user:pass@example.com", "content": "bad@example.com"},
        {"url": "https://example.com", "content": ""},
        {"url": "https://example.org", "content": "No email available."},
    ]
    assert TavilyClient.extract_emails(results) == []
def test_extract_emails_uses_raw_content_when_available():
    results = [
        {
            "url": "https://example.com/contact",
            "content": "No email in this short snippet.",
            "raw_content": "For business inquiries: info@example.com",
        }
    ]
    found = TavilyClient.extract_emails(results)
    assert len(found) == 1
    assert found[0]["email"] == "info@example.com"
def test_extract_emails_checks_content_when_raw_content_has_no_email():
    results = [
        {
            "url": "https://example.com/contact",
            "raw_content": "No address found in the extracted page.",
            "content": "Contact: contact@example.com",
        }
    ]
    found = TavilyClient.extract_emails(results)
    assert len(found) == 1
    assert found[0]["email"] == "contact@example.com"
def test_extract_emails_checks_both_fields_and_deduplicates():
    results = [
        {
            "url": "https://example.com/contact",
            "raw_content": "Email: info@example.com",
            "content": "Contact info@example.com or sales@example.com",
        }
    ]
    found = TavilyClient.extract_emails(results)
    assert [item["email"] for item in found] == [
        "info@example.com",
        "sales@example.com",
    ]
def test_normalize_website_accepts_domain_and_http_url():
    assert TavilyClient.normalize_website("example.com") == "https://example.com"
    assert (
        TavilyClient.normalize_website("https://example.com/contact")
        == "https://example.com/contact"
    )
def test_normalize_website_rejects_unsafe_or_invalid_urls():
    for value in (
        "javascript:alert(1)",
        "https://",
        "https://user:pass@example.com",
        "ftp://example.com",
    ):
        try:
            TavilyClient.normalize_website(value)
        except ValueError:
            pass
        else:
            raise AssertionError(f"Expected invalid website to be rejected: {value}")

def test_normalize_website_accepts_domain_with_valid_port():
    assert TavilyClient.normalize_website("example.com:8080/contact") == (
        "https://example.com:8080/contact"
    )
def test_normalize_website_rejects_invalid_ports():
    for value in (
        "example.com:0",
        "example.com:65536",
        "https://example.com:99999",
    ):
        try:
            TavilyClient.normalize_website(value)
        except ValueError:
            pass
        else:
            raise AssertionError(
                f"Expected invalid port to be rejected: {value}"
            )
def test_extract_emails_requires_company_or_matching_domain():
    results = [
        {
            "title": "Example Company contact",
            "url": "https://directory.test/example",
            "content": "Contact Example Company at hello@example.com",
        },
        {
            "title": "Other business",
            "url": "https://other.test/contact",
            "content": "sales@other.test",
        },
    ]
    found = TavilyClient.extract_emails(
        results,
        company_name="Example Company",
    )
    assert [item["email"] for item in found] == [
        "hello@example.com"
    ]
def test_extract_emails_accepts_company_website_domain_match():
    results = [
        {
            "title": "Contact",
            "url": "https://www.example.com/contact",
            "content": "Write to contact@example.com",
        },
        {
            "title": "Unrelated directory",
            "url": "https://unrelated.test/example",
            "content": "wrong@unrelated.test",
        },
    ]
    found = TavilyClient.extract_emails(
        results,
        company_name="Example Company",
        website="example.com",
    )
    assert [item["email"] for item in found] == [
        "contact@example.com"
    ]
def test_extract_emails_does_not_accept_unrelated_company_result():
    results = [
        {
            "title": "Another company",
            "url": "https://directory.test/another",
            "content": "Example contact: hello@another.test",
        }
    ]
    assert TavilyClient.extract_emails(
        results,
        company_name="Example Company",
        website="example.com",
    ) == []
def test_extract_emails_rejects_third_party_even_when_company_is_mentioned():
    results = [
        {
            "title": "Example Company contact details",
            "url": "https://directory.test/example-company",
            "content": "Example Company contact: hello@example.com",
        }
    ]
    assert TavilyClient.extract_emails(
        results,
        company_name="Example Company",
        website="example.com",
    ) == []
def test_extract_emails_accepts_official_subdomain():
    results = [
        {
            "title": "Support",
            "url": "https://support.example.com/contact",
            "content": "Contact support@example.com",
        }
    ]
    found = TavilyClient.extract_emails(
        results,
        company_name="Example Company",
        website="example.com",
    )
    assert [item["email"] for item in found] == ["support@example.com"]
def test_extract_emails_rejects_lookalike_domain():
    results = [
        {
            "title": "Example Company contact",
            "url": "https://example.com.attacker.test/contact",
            "content": "Contact hello@example.com",
        }
    ]
    assert TavilyClient.extract_emails(
        results,
        company_name="Example Company",
        website="example.com",
    ) == []


# Tests for controlled Tavily transport and response errors.
import pytest
import httpx
from tavily_client import TavilySearchError
class _FakeTavilyAsyncClient:
    def __init__(self, outcome):
        self.outcome = outcome
    async def __aenter__(self):
        return self
    async def __aexit__(self, exc_type, exc, tb):
        return False
    async def post(self, *args, **kwargs):
        if isinstance(self.outcome, Exception):
            raise self.outcome
        return self.outcome
@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("error_factory", "expected_code"),
    [
        (
            lambda request: httpx.ReadTimeout("timeout", request=request),
            "TAVILY_TIMEOUT",
        ),
        (
            lambda request: httpx.ConnectError("connection", request=request),
            "TAVILY_CONNECTION_ERROR",
        ),
        (
            lambda request: httpx.HTTPStatusError(
                "HTTP failure",
                request=request,
                response=httpx.Response(503, request=request),
            ),
            "TAVILY_HTTP_ERROR",
        ),
    ],
)
async def test_search_public_emails_classifies_transport_errors(
    monkeypatch, error_factory, expected_code
):
    from tavily_client import TavilyClient
    monkeypatch.setenv("TAVILY_API_KEY", "test-key")
    request = httpx.Request("POST", "https://api.tavily.com/search")
    outcome = error_factory(request)
    monkeypatch.setattr(
        "tavily_client.httpx.AsyncClient",
        lambda **kwargs: _FakeTavilyAsyncClient(outcome),
    )
    client = TavilyClient()
    with pytest.raises(TavilySearchError, match=expected_code):
        await client.search_public_emails("Example Company")
@pytest.mark.asyncio
async def test_search_public_emails_classifies_invalid_json(monkeypatch):
    from tavily_client import TavilyClient
    monkeypatch.setenv("TAVILY_API_KEY", "test-key")
    request = httpx.Request("POST", "https://api.tavily.com/search")
    response = httpx.Response(
        200,
        content=b"{invalid-json",
        headers={"content-type": "application/json"},
        request=request,
    )
    monkeypatch.setattr(
        "tavily_client.httpx.AsyncClient",
        lambda **kwargs: _FakeTavilyAsyncClient(response),
    )
    client = TavilyClient()
    with pytest.raises(TavilySearchError, match="TAVILY_INVALID_JSON"):
        await client.search_public_emails("Example Company")
@pytest.mark.asyncio
async def test_search_public_emails_classifies_invalid_response_structure(
    monkeypatch,
):
    from tavily_client import TavilyClient
    monkeypatch.setenv("TAVILY_API_KEY", "test-key")
    request = httpx.Request("POST", "https://api.tavily.com/search")
    response = httpx.Response(
        200,
        json={"unexpected": []},
        request=request,
    )
    monkeypatch.setattr(
        "tavily_client.httpx.AsyncClient",
        lambda **kwargs: _FakeTavilyAsyncClient(response),
    )
    client = TavilyClient()
    with pytest.raises(TavilySearchError, match="TAVILY_INVALID_RESPONSE"):
        await client.search_public_emails("Example Company")

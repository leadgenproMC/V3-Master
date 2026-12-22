import os
import re
from typing import Any
from urllib.parse import urlsplit
import httpx
TAVILY_SEARCH_URL = "https://api.tavily.com/search"
EMAIL_PATTERN = re.compile(
    r"(?<![A-Z0-9._%+\-])[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}(?![A-Z0-9._%+\-])",
    re.IGNORECASE,
)
DOMAIN_PORT_PATTERN = re.compile(r"^[A-Za-z0-9.-]+:\d+(?:/|$)")
SCHEME_PATTERN = re.compile(r"^[A-Za-z][A-Za-z0-9+.-]*:")
class TavilySearchError(Exception):
    """Controlled error when querying the public search service."""
class TavilyClient:
    def __init__(self) -> None:
        self.api_key = os.getenv("TAVILY_API_KEY", "").strip()
        self.timeout = 20.0
    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)
    @staticmethod
    def _is_http_url(value: Any) -> bool:
        if not isinstance(value, str) or not value.strip():
            return False
        try:
            parsed = urlsplit(value.strip())
            port = parsed.port
            return (
                parsed.scheme.lower() in {"http", "https"}
                and bool(parsed.hostname)
                and parsed.username is None
                and parsed.password is None
                and (port is None or 1 <= port <= 65535)
            )
        except ValueError:
            return False
    @staticmethod
    def normalize_website(website: str | None) -> str | None:
        if website is None or not website.strip():
            return None
        candidate = website.strip()
        lowered = candidate.lower()
        if lowered.startswith(("http://", "https://")):
            pass
        elif DOMAIN_PORT_PATTERN.match(candidate):
            candidate = f"https://{candidate}"
        elif SCHEME_PATTERN.match(candidate):
            raise ValueError("INVALID_WEBSITE_URL")
        else:
            candidate = f"https://{candidate}"
        if not TavilyClient._is_http_url(candidate):
            raise ValueError("INVALID_WEBSITE_URL")
        return candidate
    @staticmethod
    def _normalized_text(value: str) -> str:
        return " ".join(value.casefold().split())
    @staticmethod
    def _same_domain(source_url: str, website: str | None) -> bool:
        if not website:
            return False
        try:
            source_host = (
                urlsplit(source_url).hostname or ""
            ).casefold().removeprefix("www.")
            website_host = (
                urlsplit(website).hostname or ""
            ).casefold().removeprefix("www.")
        except ValueError:
            return False
        return bool(source_host and website_host) and (
            source_host == website_host
            or source_host.endswith(f".{website_host}")
        )
    @staticmethod
    def extract_emails(
        results: list[dict[str, Any]],
        company_name: str | None = None,
        website: str | None = None,
    ) -> list[dict[str, str]]:
        found: list[dict[str, str]] = []
        seen: set[str] = set()
        normalized_company = (
            TavilyClient._normalized_text(company_name)
            if company_name else ""
        )
        normalized_website = TavilyClient.normalize_website(website)
        for result in results:
            if not isinstance(result, dict):
                continue
            source_url = result.get("url")
            if not TavilyClient._is_http_url(source_url):
                continue
            title = str(result.get("title") or "")[:300]
            content_fields = (
                result.get("raw_content"),
                result.get("content"),
            )
            valid_contents = [
                item for item in content_fields
                if isinstance(item, str) and item
            ]
            searchable_text = TavilyClient._normalized_text(
                " ".join([title, *valid_contents])
            )
            company_match = bool(
                normalized_company
                and normalized_company in searchable_text
            )
            domain_match = TavilyClient._same_domain(
                source_url, normalized_website
            )
            # When the official website is known, only trust results
            # published on that domain or one of its subdomains.
            # A third-party mention of the company is not sufficient.
            if normalized_website:
                if not domain_match:
                    continue
            elif company_name and not company_match:
                continue
            for content in valid_contents:
                for match in EMAIL_PATTERN.finditer(content):
                    email = match.group(0).strip(
                        ".,;:()[]{}<>\"'"
                    )
                    normalized_email = email.casefold()
                    if not email or normalized_email in seen:
                        continue
                    seen.add(normalized_email)
                    start = max(0, match.start() - 100)
                    end = min(len(content), match.end() + 100)
                    evidence = (
                        content[start:end].replace("\n", " ").strip()
                    )
                    found.append({
                        "email": email,
                        "source_url": source_url,
                        "source_title": title,
                        "evidence": evidence,
                        "verification_status": "search_result_observed",
                    })
        return found
    async def search_public_emails(
        self,
        company_name: str,
        website: str | None = None,
    ) -> list[dict[str, str]]:
        if not self.is_configured:
            raise TavilySearchError("TAVILY_NOT_CONFIGURED")
        normalized_website = self.normalize_website(website)
        query = f'"{company_name.strip()}" email contacto'
        if normalized_website:
            query += f" {normalized_website}"
        payload = {
            "api_key": self.api_key,
            "query": query,
            "topic": "general",
            "search_depth": "basic",
            "max_results": 5,
            "include_answer": False,
            "include_raw_content": True,
        }
        try:
            async with httpx.AsyncClient(
                timeout=self.timeout
            ) as client:
                response = await client.post(
                    TAVILY_SEARCH_URL,
                    json=payload,
                )
                response.raise_for_status()
                data = response.json()
        except httpx.TimeoutException as exc:
            raise TavilySearchError("TAVILY_TIMEOUT") from exc
        except httpx.HTTPStatusError as exc:
            raise TavilySearchError("TAVILY_HTTP_ERROR") from exc
        except httpx.ConnectError as exc:
            raise TavilySearchError("TAVILY_CONNECTION_ERROR") from exc
        except httpx.RequestError as exc:
            raise TavilySearchError("TAVILY_CONNECTION_ERROR") from exc
        except ValueError as exc:
            raise TavilySearchError("TAVILY_INVALID_JSON") from exc
        if not isinstance(data, dict):
            raise TavilySearchError("TAVILY_INVALID_RESPONSE")
        results = data.get("results")
        if not isinstance(results, list):
            raise TavilySearchError("TAVILY_INVALID_RESPONSE")
        return self.extract_emails(
            results,
            company_name=company_name,
            website=normalized_website,
        )
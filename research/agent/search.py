"""Web search with a fallback chain: Tavily -> SearXNG -> stop with a clear message.

Tavily answers (from Tavily's error docs):
  200      -> results, with each page's text included
  432, 433 -> credits used up (plan limit, pay-as-you-go limit). Tavily is skipped until the 1st of next month,
              and that date is saved in data/search_state.json so it survives restarts.
  429      -> too many requests this minute. SearXNG is used for this search only.
  other    -> SearXNG is used for this search only.
SearXNG returns only titles and addresses, so each page is read with Fetcher (which obeys robots.txt and
runs all the security checks). SearXNG searches are kept at least SEARXNG_GAP seconds apart.

Tavily reads the pages on its own servers, so our fetcher's checks do not see them. Its results get the
checks that still apply: https only, and Google Safe Browsing. A result that fails is dropped before the
model sees its text. If Safe Browsing cannot be checked, every Tavily result is dropped (fail closed).
Tavily and SearXNG themselves are our own chosen services, so they are not checked.
"""
import json
from datetime import date
from pathlib import Path

import httpx

from . import config
from .fetch import Fetcher, FetchFailed, FetchSkipped
from .limits import RateLimiter
from .safety import Blocked, SafeBrowsing, SafetyCheckFailed, https_only


class SearchFailed(Exception):
    """No search service worked. The message says why, for each service."""


class _ServiceError(Exception):
    pass


class _TavilyOut(Exception):
    pass


def first_of_next_month(today: date) -> date:
    return date(today.year + 1, 1, 1) if today.month == 12 else date(today.year, today.month + 1, 1)


class Search:
    def __init__(self, http: httpx.Client | None = None, fetcher: Fetcher | None = None,
                 limiter: RateLimiter | None = None, state_file: Path = config.STATE_FILE, today=date.today,
                 safe: SafeBrowsing | None = None):
        self.http = http or httpx.Client(timeout=config.TIMEOUT)
        self.safe = safe or SafeBrowsing(self.http)
        self.fetcher = fetcher or Fetcher(http, safe=self.safe)   # its own non-reusing client when http is None
        self.limiter = limiter or RateLimiter(config.SEARXNG_GAP)
        self.state_file = Path(state_file)
        self.today = today

    # --- the saved "Tavily is out of credits until" date ---
    def _paused_until(self) -> date | None:
        try:
            until = date.fromisoformat(json.loads(self.state_file.read_text())["tavily_paused_until"])
        except (OSError, ValueError, KeyError):
            return None
        return until if self.today() < until else None

    def _pause_tavily(self) -> date:
        until = first_of_next_month(self.today())
        self.state_file.parent.mkdir(parents=True, exist_ok=True)
        self.state_file.write_text(json.dumps({"tavily_paused_until": until.isoformat()}))
        return until

    # --- the services ---
    def _tavily(self, query: str) -> list[dict]:
        try:
            r = self.http.post(config.TAVILY_URL,
                               headers={"Authorization": f"Bearer {config.tavily_key()}"},
                               json={"query": query, "max_results": config.MAX_RESULTS, "include_raw_content": "text"})
        except httpx.HTTPError as e:
            raise _ServiceError(f"not reachable ({type(e).__name__})")
        if r.status_code in (432, 433):
            raise _TavilyOut()
        if r.status_code == 429:
            raise _ServiceError("too many requests this minute (HTTP 429)")
        if r.status_code != 200:
            raise _ServiceError(f"HTTP {r.status_code}")
        return [{"title": x.get("title", ""), "url": x["url"],
                 "text": (x.get("raw_content") or x.get("content") or "")[: config.MAX_TEXT]}
                for x in r.json().get("results", [])]

    def _searxng(self, query: str, notes: list[str]) -> list[dict]:
        self.limiter.wait()
        try:
            r = self.http.get(config.SEARXNG_URL + "/search", params={"q": query, "format": "json"},
                              headers={"User-Agent": config.USER_AGENT})
        except httpx.HTTPError as e:
            raise _ServiceError(f"not reachable at {config.SEARXNG_URL} ({type(e).__name__})")
        if r.status_code == 403:
            raise _ServiceError("refused JSON (add 'json' to search.formats in its settings.yml)")
        if r.status_code != 200:
            raise _ServiceError(f"HTTP {r.status_code}")
        results = []
        for x in r.json().get("results", [])[: config.MAX_RESULTS]:
            try:
                page = self.fetcher(x["url"])
            except (FetchSkipped, FetchFailed) as e:
                notes.append(f"page skipped: {e}")
                continue
            results.append({"title": x.get("title") or page["title"], "url": page["url"], "text": page["text"]})
        return results

    def _screen(self, results: list[dict], notes: list[str]) -> list[dict]:
        """Drops Tavily results that are not https or that Safe Browsing lists as dangerous."""
        kept = []
        for r in results:
            try:
                https_only(r["url"])
                kept.append(r)
            except Blocked as e:
                notes.append(f"result dropped: {e}")
        try:
            bad = self.safe.unsafe([r["url"] for r in kept])
        except SafetyCheckFailed as e:
            notes.append(f"all results dropped: {e}")
            return []
        for r in kept:
            if r["url"] in bad:
                notes.append(f"result dropped: Google Safe Browsing lists it as dangerous: {r['url']}")
        return [r for r in kept if r["url"] not in bad]

    # --- the chain ---
    def __call__(self, query: str) -> dict:
        """Returns {"engine": "tavily" or "searxng", "results": [{"title", "url", "text"}], "notes": [...]}."""
        notes: list[str] = []
        until = self._paused_until()
        if until:
            notes.append(f"Tavily skipped: out of credits until {until.isoformat()}")
        elif not config.tavily_key():
            notes.append("Tavily skipped: no TAVILY_API_KEY in research/.env")
        else:
            try:
                return {"engine": "tavily", "results": self._screen(self._tavily(query), notes), "notes": notes}
            except _TavilyOut:
                notes.append(f"Tavily out of credits, paused until {self._pause_tavily().isoformat()}")
            except _ServiceError as e:
                notes.append(f"Tavily failed: {e}")
        try:
            return {"engine": "searxng", "results": self._searxng(query, notes), "notes": notes}
        except _ServiceError as e:
            notes.append(f"SearXNG failed: {e}")
        raise SearchFailed("No search service worked. " + "; ".join(notes)
                           + ". Use the saved guide for this email kind, or the fixed rules.")

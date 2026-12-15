"""Fetch one web page and keep its main text, after the security checks in safety.py.

Every request, including each redirect step and robots.txt, goes through _get:
  1. https only.
  2. the site's name is turned into IP numbers; all must be public. We then connect to that checked IP number,
     while the site's name is still used for its certificate check (so the connection is to the real site).
     Connections are not reused, so a connection made for one site never carries another site's page.
  3. the download stops after MAX_BYTES (counted after unpacking) or PAGE_TIME seconds in total.
Before a page (not robots.txt) is requested, its address is checked with Google Safe Browsing.

robots.txt is read first. This follows RFC 9309 (the robots.txt standard), with one stricter choice:
  robots.txt found (200)          -> follow its rules
  401 or 403                      -> skip the whole site (the RFC allows reading; we choose not to)
  other 4xx (e.g. 404, no file)   -> every page may be read
  5xx, no answer, or blocked      -> skip the whole site (RFC 9309: "unreachable" means "disallow all")
Redirects are followed one at a time; every new address gets all the checks again.
"""
import time
from urllib.parse import urljoin, urlsplit
from urllib.robotparser import RobotFileParser

import httpx
import trafilatura
from lxml import html as lxml_html

from . import config
from .safety import Blocked, SafeBrowsing, SafetyCheckFailed, https_only, public_ip, resolve


class FetchSkipped(Exception):
    """robots.txt does not allow this page."""


class FetchFailed(Exception):
    """The page could not be read, has no main text, or failed a security check."""


def visible_text(html: str) -> str:
    """All the text a reader can see, one text part per line: header, byline, author box and footer included.
    Code that is never shown (scripts, styles, the head, comments) is left out. trafilatura.html2txt is not used
    because it removes footers and side boxes, where sites often say who wrote the page.
    """
    try:
        tree = lxml_html.document_fromstring(html)
    except ValueError:                                     # a page that starts with <?xml ... encoding=...?>
        tree = lxml_html.document_fromstring(html.encode("utf-8"))
    for hidden in tree.xpath("//head|//script|//style|//noscript|//template|//svg|//comment()"):
        if hidden.getparent() is not None:                 # a comment before <html> has no parent: not shown anyway
            hidden.drop_tree()
    for el in tree.iter():                                 # a line break around each block, none inside a sentence
        if isinstance(el.tag, str) and el.tag in _BLOCKS:
            el.text = "\n" + (el.text or "")
            el.tail = "\n" + (el.tail or "")
    lines = (" ".join(line.split()) for line in tree.text_content().splitlines())
    return "\n".join(line for line in lines if line)


_BLOCKS = {"p", "div", "br", "li", "ul", "ol", "dl", "dt", "dd", "h1", "h2", "h3", "h4", "h5", "h6", "table", "tr",
           "td", "th", "section", "article", "header", "footer", "aside", "nav", "main", "blockquote", "pre",
           "figure", "figcaption", "address", "form", "hr"}


def safe_client() -> httpx.Client:
    """A web client that never reuses a connection (see point 2 above) and checks every certificate."""
    return httpx.Client(timeout=config.TIMEOUT, verify=True,
                        limits=httpx.Limits(max_keepalive_connections=0))


class _Answer:
    def __init__(self, status: int, headers: httpx.Headers, body: bytes, cut: bool):
        self.status, self.headers, self.body, self.cut = status, headers, body, cut

    @property
    def is_redirect(self) -> bool:
        return self.status in (301, 302, 303, 307, 308) and "location" in self.headers

    def text(self) -> str:
        charset = httpx.Response(200, headers=self.headers).charset_encoding or "utf-8"
        try:
            return self.body.decode(charset, errors="replace")
        except LookupError:
            return self.body.decode("utf-8", errors="replace")


class Fetcher:
    def __init__(self, http: httpx.Client | None = None, max_text: int = config.MAX_TEXT,
                 resolver=resolve, safe: SafeBrowsing | None = None,
                 max_bytes: int = config.MAX_BYTES, page_time: float = config.PAGE_TIME, clock=time.monotonic):
        self.http = http or safe_client()
        self.max_text = max_text
        self.resolver = resolver
        self.safe = safe or SafeBrowsing()
        self.max_bytes = max_bytes
        self.page_time = page_time
        self.clock = clock
        self.robots: dict[str, RobotFileParser] = {}     # one parsed robots.txt per site, read once

    def _get(self, url: str) -> _Answer:
        """One request with all the checks. Raises Blocked or FetchFailed."""
        https_only(url)
        parts = urlsplit(url)
        ip = public_ip(parts.hostname or "", self.resolver)
        netloc = f"[{ip}]" if ":" in ip else ip
        if parts.port:
            netloc += f":{parts.port}"
        target = parts._replace(netloc=netloc).geturl()
        headers = {"User-Agent": config.USER_AGENT, "Host": parts.netloc, "Connection": "close"}
        start = self.clock()
        try:
            with self.http.stream("GET", target, headers=headers,
                                  extensions={"sni_hostname": parts.hostname}) as r:
                body, cut = bytearray(), False
                for chunk in r.iter_bytes():                  # already unpacked if the page was compressed
                    body += chunk
                    if len(body) >= self.max_bytes:
                        body, cut = body[: self.max_bytes], True
                        break
                    if self.clock() - start > self.page_time:
                        raise FetchFailed(f"{url} took more than {self.page_time} seconds")
                return _Answer(r.status_code, r.headers, bytes(body), cut)
        except httpx.HTTPError as e:
            raise FetchFailed(f"could not reach {url} ({type(e).__name__})")

    def _rules(self, url: str) -> RobotFileParser:
        parts = urlsplit(url)
        site = f"{parts.scheme}://{parts.netloc}"
        if site not in self.robots:
            rules = RobotFileParser()
            try:
                where = site + "/robots.txt"
                for _ in range(config.MAX_REDIRECTS + 1):
                    a = self._get(where)
                    if not a.is_redirect:
                        break
                    where = urljoin(where, a.headers["location"])
                if a.status == 200:
                    rules.parse(a.text().splitlines())
                elif a.status in (401, 403) or a.status >= 500 or a.is_redirect:
                    rules.disallow_all = True
                else:
                    rules.allow_all = True
            except (Blocked, FetchFailed):
                rules.disallow_all = True
            self.robots[site] = rules
        return self.robots[site]

    def allowed(self, url: str) -> bool:
        return self._rules(url).can_fetch(config.USER_AGENT, url)

    def __call__(self, url: str) -> dict:
        """Returns {"url", "title", "text"}: the page's main text. Raises FetchSkipped or FetchFailed."""
        url, kind, html = self._download(url)
        text = html if "text/plain" in kind else trafilatura.extract(html, include_comments=False)
        if not text or not text.strip():
            raise FetchFailed(f"no main text found on {url}")
        meta = trafilatura.extract_metadata(html) if "html" in kind else None
        return {"url": url, "title": (meta.title if meta and meta.title else ""), "text": text[: self.max_text]}

    def full(self, url: str) -> dict:
        """Returns {"full_text", "author", "site_name"}: all the page's visible text (header, byline, author box
        and footer too, not only the main text), and the author and site name the page gives in its code
        (meta tags and schema.org data). Raises FetchSkipped or FetchFailed.
        """
        url, kind, html = self._download(url)
        if "html" not in kind:
            return {"full_text": html[: self.max_text], "author": "", "site_name": ""}
        meta = trafilatura.extract_metadata(html)
        text = visible_text(html)
        if not text.strip():
            raise FetchFailed(f"no text found on {url}")
        return {"full_text": text[: self.max_text], "author": (meta.author if meta else None) or "",
                "site_name": (meta.sitename if meta else None) or ""}

    def _download(self, url: str) -> tuple[str, str, str]:
        """All the checks, robots.txt and redirects. Returns (final address, content type, page code)."""
        for _ in range(config.MAX_REDIRECTS + 1):
            try:
                https_only(url)
                public_ip(urlsplit(url).hostname or "", self.resolver)    # checked again at connection time
                self.safe.check(url)
            except (Blocked, SafetyCheckFailed) as e:
                raise FetchFailed(f"blocked: {e}")
            if not self.allowed(url):
                raise FetchSkipped(f"robots.txt does not allow {url}")
            try:
                a = self._get(url)
            except Blocked as e:
                raise FetchFailed(f"blocked: {e}")
            if a.is_redirect:
                url = urljoin(url, a.headers["location"])
                continue
            break
        else:
            raise FetchFailed(f"more than {config.MAX_REDIRECTS} redirects")

        if a.status != 200:
            raise FetchFailed(f"{url} answered HTTP {a.status}")
        kind = a.headers.get("content-type", "")
        if "html" not in kind and "text/plain" not in kind:
            raise FetchFailed(f"{url} is not a web page ({kind or 'unknown type'})")
        return url, kind, a.text()

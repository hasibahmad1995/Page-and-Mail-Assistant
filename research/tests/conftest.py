"""A fake internet for the tests. No real request leaves the computer.

FakeWeb maps an address (without the ?query part) to a fake answer, and counts every request.
An address with no answer behaves like a site that cannot be reached.
The fetcher connects to an IP number and sends the site's name in the Host header, so FakeWeb rebuilds the
address from the Host header. It also records the IP number and the certificate name (sni_hostname) used.

fake_resolver: every site name points to PUBLIC_IP, unless listed in PRIVATE (then to its private IP).
FakeSafe: a fake Google Safe Browsing. `flagged` addresses are dangerous; `down=True` means it cannot be reached.
"""
import sys
from collections import Counter
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from agent.fetch import Fetcher                                    # noqa: E402
from agent.safety import SafetyCheckFailed                         # noqa: E402

PUBLIC_IP = "93.184.216.34"
PRIVATE = {"router.example": "192.168.1.1", "metadata.example": "169.254.169.254", "me.example": "127.0.0.1"}


def fake_resolver(host):
    return [PRIVATE.get(host, PUBLIC_IP)]


class FakeSafe:
    def __init__(self, flagged=(), down=False):
        self.flagged, self.down, self.asked = set(flagged), down, []

    def unsafe(self, urls):
        self.asked += list(urls)
        if self.down:
            raise SafetyCheckFailed("Safe Browsing not reachable (test)")
        return {u for u in urls if u in self.flagged}

    def check(self, url):
        from agent.safety import Blocked
        if url in self.unsafe([url]):
            raise Blocked(f"Google Safe Browsing lists this address as dangerous: {url}")


def fetcher(web, **kw):
    """A Fetcher on the fake internet, with the fake resolver and a fake Safe Browsing that flags nothing."""
    kw.setdefault("resolver", fake_resolver)
    kw.setdefault("safe", FakeSafe())
    return Fetcher(web.client(), **kw)

ARTICLE = """<html><head><title>{title}</title></head><body><article>
<h1>{title}</h1>
<p>{body}</p>
<p>Most professors receive many requests every term, so a clear and early email makes their work easier.
Give them the deadline, the program and your CV in the first message.</p>
<p>Thank them afterwards and tell them the result of your application when you hear back.</p>
</article></body></html>"""


def page(title="How to ask for a reference", body="Ask at least three weeks before the deadline."):
    return httpx.Response(200, headers={"content-type": "text/html; charset=utf-8"},
                          text=ARTICLE.format(title=title, body=body))


class FakeWeb:
    def __init__(self):
        self.routes = {}
        self.calls = Counter()
        self.connections = []          # (IP number or name connected to, Host header, certificate name)

    def __setitem__(self, url, answer):
        self.routes[url] = answer

    def handler(self, request: httpx.Request):
        host = request.headers.get("host", request.url.netloc.decode())
        sni = request.extensions.get("sni_hostname")
        self.connections.append((request.url.host, host, sni))
        url = str(request.url.copy_with(query=None, netloc=host.encode()))
        self.calls[url] += 1
        if url not in self.routes:
            raise httpx.ConnectError("no such site", request=request)
        answer = self.routes[url]
        if callable(answer):
            return answer(request)
        return httpx.Response(answer.status_code, headers=answer.headers, content=answer.content)   # a fresh copy

    def client(self):
        return httpx.Client(transport=httpx.MockTransport(self.handler))


@pytest.fixture
def web():
    return FakeWeb()

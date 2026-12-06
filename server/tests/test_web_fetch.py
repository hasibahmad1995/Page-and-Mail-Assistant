import httpx
import pytest

from server.research.fetch import FetchFailed, FetchSkipped
from .fakeweb import fetcher, page

SITE = "https://advice.example"


def test_robots_forbids_the_page_so_it_is_never_requested(web):
    web[SITE + "/robots.txt"] = httpx.Response(200, text="User-agent: *\nDisallow: /private/")
    web[SITE + "/private/tips"] = page()
    with pytest.raises(FetchSkipped):
        fetcher(web)(SITE + "/private/tips")
    assert web.calls[SITE + "/private/tips"] == 0


def test_robots_forbids_only_our_user_agent(web):
    web[SITE + "/robots.txt"] = httpx.Response(200, text="User-agent: PageMailResearch\nDisallow: /")
    with pytest.raises(FetchSkipped):
        fetcher(web)(SITE + "/tips")


def test_no_robots_file_means_allowed_and_main_text_is_kept(web):
    web[SITE + "/robots.txt"] = httpx.Response(404)
    web[SITE + "/tips"] = page()
    got = fetcher(web)(SITE + "/tips")
    assert got["title"] == "How to ask for a reference"
    assert "three weeks before the deadline" in got["text"]
    assert "<p>" not in got["text"]


@pytest.mark.parametrize("robots", [httpx.Response(503), httpx.Response(403), None])
def test_robots_unreachable_or_forbidden_skips_the_site(web, robots):
    if robots is not None:                       # None: the site does not answer at all
        web[SITE + "/robots.txt"] = robots
    web[SITE + "/tips"] = page()
    with pytest.raises(FetchSkipped):
        fetcher(web)(SITE + "/tips")
    assert web.calls[SITE + "/tips"] == 0


def test_robots_is_read_once_per_site(web):
    web[SITE + "/robots.txt"] = httpx.Response(404)
    web[SITE + "/a"] = page()
    web[SITE + "/b"] = page()
    f = fetcher(web)
    f(SITE + "/a")
    f(SITE + "/b")
    assert web.calls[SITE + "/robots.txt"] == 1


def test_redirect_to_a_site_that_forbids_us_is_skipped(web):
    web[SITE + "/robots.txt"] = httpx.Response(404)
    web[SITE + "/go"] = httpx.Response(301, headers={"location": "https://closed.example/tips"})
    web["https://closed.example/robots.txt"] = httpx.Response(200, text="User-agent: *\nDisallow: /")
    web["https://closed.example/tips"] = page()
    with pytest.raises(FetchSkipped):
        fetcher(web)(SITE + "/go")
    assert web.calls["https://closed.example/tips"] == 0


def test_redirect_to_an_allowed_page_is_followed(web):
    web[SITE + "/robots.txt"] = httpx.Response(404)
    web[SITE + "/old"] = httpx.Response(301, headers={"location": "/new"})
    web[SITE + "/new"] = page()
    assert fetcher(web)(SITE + "/old")["url"] == SITE + "/new"


def test_a_pdf_is_not_read(web):
    web[SITE + "/robots.txt"] = httpx.Response(404)
    web[SITE + "/guide.pdf"] = httpx.Response(200, headers={"content-type": "application/pdf"}, content=b"%PDF")
    with pytest.raises(FetchFailed, match="not a web page"):
        fetcher(web)(SITE + "/guide.pdf")


def test_long_text_is_cut(web):
    web[SITE + "/robots.txt"] = httpx.Response(404)
    web[SITE + "/tips"] = page()
    assert len(fetcher(web, max_text=50)(SITE + "/tips")["text"]) == 50

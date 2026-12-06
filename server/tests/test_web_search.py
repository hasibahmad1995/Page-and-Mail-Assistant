import json
from datetime import date

import httpx
import pytest

from server.research import config
from server.research.limits import RateLimiter
from server.research.search import Search, SearchFailed, first_of_next_month
from .fakeweb import FakeSafe, fetcher, page

TAVILY = config.TAVILY_URL
SEARX = config.SEARXNG_URL + "/search"
TAVILY_OK = httpx.Response(200, json={"results": [
    {"title": "Reference tips", "url": "https://a.example/tips", "content": "short", "raw_content": "full text A"}]})
SEARX_OK = httpx.Response(200, json={"results": [
    {"title": "Tips B", "url": "https://b.example/tips"}, {"title": "Tips C", "url": "https://c.example/tips"}]})
FAKE_KEY = "tvly-fake-key-for-tests"


@pytest.fixture(autouse=True)
def fake_key(monkeypatch):
    monkeypatch.setenv("TAVILY_API_KEY", FAKE_KEY)


@pytest.fixture
def state(tmp_path):
    return tmp_path / "search_state.json"


def make(web, state, today=date(2026, 11, 30), safe=None):
    no_wait = RateLimiter(0, clock=lambda: 0, sleep=lambda s: None)
    safe = safe or FakeSafe()
    return Search(web.client(), fetcher=fetcher(web, safe=safe), limiter=no_wait, state_file=state,
                  today=lambda: today, safe=safe)


def searx_pages(web):
    web[SEARX] = SEARX_OK
    for site in ("https://b.example", "https://c.example"):
        web[site + "/robots.txt"] = httpx.Response(404)
        web[site + "/tips"] = page(body=f"Advice from {site}.")


def test_tavily_is_used_when_it_works(web, state):
    web[TAVILY] = TAVILY_OK
    got = make(web, state)("ask professor for reference letter")
    assert got["engine"] == "tavily"
    assert got["results"] == [{"title": "Reference tips", "url": "https://a.example/tips", "text": "full text A"}]
    assert web.calls[SEARX] == 0


def test_tavily_gets_the_key_in_the_header_and_page_text_is_asked_for(web, state):
    seen = {}

    def tavily(request):
        seen["auth"] = request.headers["authorization"]
        seen["body"] = json.loads(request.content)
        return TAVILY_OK
    web[TAVILY] = tavily
    make(web, state)("q")
    assert seen["auth"] == f"Bearer {FAKE_KEY}"
    assert seen["body"]["include_raw_content"] == "text"


@pytest.mark.parametrize("code", [432, 433])
def test_out_of_credits_switches_to_searxng_and_tavily_is_not_tried_again(web, state, code):
    web[TAVILY] = httpx.Response(code)
    searx_pages(web)
    s = make(web, state)
    first = s("q1")
    second = s("q2")
    assert first["engine"] == second["engine"] == "searxng"
    assert web.calls[TAVILY] == 1                                    # not retried on the second search
    assert json.loads(state.read_text()) == {"tavily_paused_until": "2026-12-01"}
    assert "paused until 2026-12-01" in first["notes"][0]
    assert "skipped: out of credits until 2026-12-01" in second["notes"][0]


def test_the_pause_survives_a_restart(web, state):
    state.write_text(json.dumps({"tavily_paused_until": "2026-12-01"}))
    web[TAVILY] = TAVILY_OK
    searx_pages(web)
    assert make(web, state)("q")["engine"] == "searxng"
    assert web.calls[TAVILY] == 0


def test_tavily_is_tried_again_next_month(web, state):
    state.write_text(json.dumps({"tavily_paused_until": "2026-12-01"}))
    web[TAVILY] = TAVILY_OK
    assert make(web, state, today=date(2026, 12, 1))("q")["engine"] == "tavily"


def test_first_of_next_month_in_december():
    assert first_of_next_month(date(2026, 12, 15)) == date(2027, 1, 1)


@pytest.mark.parametrize("answer", [httpx.Response(429), httpx.Response(500), None])
def test_other_tavily_problems_use_searxng_once_without_pausing(web, state, answer):
    if answer is not None:                       # None: Tavily does not answer at all
        web[TAVILY] = answer
    searx_pages(web)
    assert make(web, state)("q")["engine"] == "searxng"
    assert not state.exists()


def test_no_key_skips_tavily(web, state, monkeypatch):
    monkeypatch.setenv("TAVILY_API_KEY", "")
    web[TAVILY] = TAVILY_OK
    searx_pages(web)
    got = make(web, state)("q")
    assert got["engine"] == "searxng" and web.calls[TAVILY] == 0
    assert "no TAVILY_API_KEY" in got["notes"][0]


def test_searxng_pages_are_read_with_robots_check(web, state):
    web[TAVILY] = httpx.Response(432)
    searx_pages(web)
    web["https://c.example/robots.txt"] = httpx.Response(200, text="User-agent: *\nDisallow: /")
    got = make(web, state)("q")
    assert [r["url"] for r in got["results"]] == ["https://b.example/tips"]
    assert "Advice from https://b.example" in got["results"][0]["text"]
    assert web.calls["https://c.example/tips"] == 0
    assert any("robots.txt does not allow https://c.example/tips" in n for n in got["notes"])


def test_searxng_down_stops_with_a_clear_message(web, state):
    web[TAVILY] = httpx.Response(432)                # SearXNG has no route: it does not answer
    with pytest.raises(SearchFailed) as e:
        make(web, state)("q")
    msg = str(e.value)
    assert "Tavily out of credits" in msg
    assert "SearXNG failed: not reachable" in msg


def test_searxng_without_json_says_how_to_fix_it(web, state):
    web[TAVILY] = httpx.Response(432)
    web[SEARX] = httpx.Response(403)
    with pytest.raises(SearchFailed, match="search.formats"):
        make(web, state)("q")


def test_the_key_never_appears_in_messages(web, state):
    web[TAVILY] = httpx.Response(401, json={"detail": {"error": "bad key"}})
    with pytest.raises(SearchFailed) as e:
        make(web, state)("q")
    assert FAKE_KEY not in str(e.value)


def test_searxng_searches_wait_for_the_rate_limit(web, state):
    web[TAVILY] = httpx.Response(432)
    searx_pages(web)
    slept = []
    limiter = RateLimiter(2.0, clock=lambda: 0.0, sleep=slept.append)    # the clock stands still
    safe = FakeSafe()
    s = Search(web.client(), fetcher=fetcher(web, safe=safe), limiter=limiter, state_file=state,
               today=lambda: date(2026, 11, 30), safe=safe)
    s("q1")
    s("q2")
    assert slept == [2.0]


# --- security checks on Tavily results ---

def tavily_results(*urls):
    return httpx.Response(200, json={"results": [{"title": u, "url": u, "raw_content": "text of " + u} for u in urls]})


def test_a_tavily_result_on_http_is_dropped(web, state):
    web[TAVILY] = tavily_results("http://plain.example/a", "https://a.example/tips")
    got = make(web, state)("q")
    assert [r["url"] for r in got["results"]] == ["https://a.example/tips"]
    assert any("not https: http://plain.example/a" in n for n in got["notes"])


def test_a_tavily_result_google_lists_as_dangerous_is_dropped(web, state):
    web[TAVILY] = tavily_results("https://bad.example/a", "https://a.example/tips")
    got = make(web, state, safe=FakeSafe(flagged={"https://bad.example/a"}))("q")
    assert [r["url"] for r in got["results"]] == ["https://a.example/tips"]


def test_when_safe_browsing_is_down_no_tavily_result_is_kept(web, state):
    web[TAVILY] = tavily_results("https://a.example/tips")
    got = make(web, state, safe=FakeSafe(down=True))("q")
    assert got["results"] == [] and any("all results dropped" in n for n in got["notes"])


# --- what the search agent sees ---

def test_the_agent_sees_the_start_of_each_page_but_the_whole_page_is_kept():
    from server.research.tools import make_search_tool
    long_text = "word " * 2_000                                       # 10,000 characters
    tool, pages = make_search_tool(lambda q: {"results": [{"title": "T", "url": "https://a.example/x",
                                                           "text": long_text}], "notes": []})
    shown = tool.invoke({"question": 1, "query": "q"})
    from server.research.safety import END, START
    assert shown["results"][0]["text"] == START + "\n" + long_text[: config.PREVIEW] + "\n" + END
    assert pages["https://a.example/x"]["text"] == long_text


def test_each_question_gets_at_most_max_pages():
    from server.research.tools import make_search_tool
    batches = iter([[f"https://a.example/{i}" for i in range(3)], [f"https://b.example/{i}" for i in range(3)],
                    ["https://c.example/0"], [f"https://d.example/{i}" for i in range(3)]])
    tool, pages = make_search_tool(lambda q: {"results": [{"title": "T", "url": u, "text": "t"} for u in next(batches)],
                                              "notes": []}, max_pages=5)
    tool.invoke({"question": 1, "query": "q1"})
    second = tool.invoke({"question": 1, "query": "q1 again"})
    third = tool.invoke({"question": 1, "query": "q1 once more"})
    other = tool.invoke({"question": 2, "query": "q2"})
    assert len(second["results"]) == 2 and "page limit reached for question 1" in second["notes"][-1]
    assert third["results"] == []                                   # question 1 is full
    assert len(other["results"]) == 3                               # question 2 has its own 5
    assert len(pages) == 8 and "https://b.example/2" not in pages

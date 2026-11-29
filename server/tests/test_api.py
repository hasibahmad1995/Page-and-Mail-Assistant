"""The server's endpoints and the LangGraph flows behind them, with a fake model (no AI needed)."""
import httpx
import pytest

from server import llm, routing
from server.main import app

from .conftest import FILES

PAGE = {"title": "Junior Engineer", "url": "https://x.example/job", "text": "Junior Engineer. Contact jobs@x.example", "emails": ["jobs@x.example"]}
SETTINGS = {"baseUrl": "http://localhost:11434/v1", "model": "m", "profile": "Sam"}
EMAIL = "<email>\nTo: {to}\nSubject: Application\n\nDear Ms Brandt,\n\nI am thrilled to apply.\n\nKind regards,\nSam\n</email>"


def body(text="hi", draft=None, **kw):
    return {"settings": SETTINGS, "page": PAGE, "messages": [{"role": "user", "content": text}], "text": text,
            "draft": draft or {"to": "", "subject": "", "body": ""}, "files": [], **kw}


@pytest.fixture
def model(monkeypatch):
    """A fake model: answers from a list of replies, and records which requests it got."""
    state = {"replies": [], "calls": []}

    async def call_llm(settings, messages, tools=None):
        if not settings.base_url or not settings.model:
            raise llm.LlmError("no_settings")
        state["calls"].append("tool" if tools else ("email" if "WRITING EMAILS" in messages[0]["content"] else "plain"))
        r = state["replies"].pop(0)
        if isinstance(r, Exception):
            raise r
        return {"content": r.get("content", ""), "tool_calls": r.get("tools", []), "usage": {"prompt_tokens": 900}}

    monkeypatch.setattr(llm, "call_llm", call_llm)
    monkeypatch.setattr(routing, "no_tools", set())
    return state


@pytest.fixture
async def client():
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as c:
        yield c


async def test_question_answered(client, model):
    model["replies"] = [{"content": "The salary is 50k."}]
    r = (await client.post("/chat", json=body("what's the salary?"))).json()
    assert (r["kind"], r["text"], r["route"], r["usage"], model["calls"]) == ("answer", "The salary is 50k.", "tool", {"promptTokens": 900}, ["tool"])


async def test_email_by_tool(client, model):
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/chat", json=body("reach out to them"))).json()
    assert (r["kind"], r["route"], r["draft"]["to"], model["calls"]) == ("email", "tool", "jobs@x.example", ["tool", "email"])
    assert r["note"] == "I've put the email in the Email draft box above."


async def test_one_address_on_the_page_fills_to(client, model):
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="")}]
    r = (await client.post("/chat", json=body("Write an email to apply"))).json()
    assert (r["route"], r["draft"]["to"], model["calls"]) == ("tool", "jobs@x.example", ["tool", "email"])


async def test_marker_when_tools_refused(client, model):
    model["replies"] = [llm.LlmError(status=400, body="does not support tools"), {"content": "<write_email/>"}, {"content": EMAIL.format(to="")},
                        {"content": "<write_email/>"}, {"content": EMAIL.format(to="")}]
    r = (await client.post("/chat", json=body("let them know"))).json()
    assert (r["kind"], r["route"], model["calls"]) == ("email", "marker", ["tool", "plain", "email"])
    r = (await client.post("/chat", json=body("ping them"))).json()
    assert (r["route"], model["calls"][3:]) == ("marker", ["plain", "email"])   # remembered for this model


async def test_email_written_in_chat_is_offered(client, model):
    model["replies"] = [{"content": "Sure:\n\nDear Ms Brandt,\n\nI apply.\n\nKind regards,\nSam"}]
    r = (await client.post("/chat", json=body("show an example"))).json()
    assert (r["kind"], r["offerDraft"]) == ("answer", True)


async def test_email_step_may_still_answer(client, model):
    model["replies"] = [{"tools": ["write_email"]}, {"content": "That is a list, not an email: 1. Rust 2. C++"}]
    r = (await client.post("/chat", json=body("rewrite this as a list"))).json()
    assert (r["kind"], r["route"], model["calls"]) == ("answer", "tool", ["tool", "email"])


async def test_draft_button_unexpected_layout(client, model):
    model["replies"] = [{"content": "Some text without the email format."}]
    r = (await client.post("/draft", json=body())).json()
    assert (r["layout"], r["draft"]["body"], r["draft"]["to"]) == ("unexpected", "Some text without the email format.", "jobs@x.example")


async def test_humanize_changed_and_reported(client, model):
    model["replies"] = [{"content": "<email>\nSubject: Application\n\nDear Ms Brandt,\n\nI would like to apply.\n\nKind regards,\nSam\n</email>"}]
    draft = {"to": "jobs@x.example", "subject": "Application", "body": "Dear Ms Brandt,\n\nI am thrilled to apply.\n\nKind regards,\nSam"}
    r = (await client.post("/humanize", json=body(draft=draft))).json()
    assert (r["changed"], r["draft"]["body"], r["draft"]["to"], r["report"]) == (
        True, "Dear Ms Brandt,\n\nI would like to apply.\n\nKind regards,\nSam", "jobs@x.example", {"dropped": [], "added": [], "phrases": [1, 0]})


async def test_humanize_rewrite_that_drops_a_fact_is_not_kept(client, model):
    # the rewrite drops "3 years"; the code's own steps still fix the phrase
    model["replies"] = [{"content": "<email>\nSubject: A\n\nDear Ms Brandt,\n\nI would like to apply.\n\nKind regards,\nSam\n</email>"}, {"content": "1. x"}]
    draft = {"to": "", "subject": "A", "body": "Dear Ms Brandt,\n\nI am thrilled to apply after 3 years at Zalando.\n\nKind regards,\nSam"}
    r = (await client.post("/humanize", json=body(draft=draft))).json()
    assert r["draft"]["body"] == "Dear Ms Brandt,\n\nI would like to apply after 3 years at Zalando.\n\nKind regards,\nSam"


async def test_humanize_nothing_to_change(client, model):
    model["replies"] = [{"content": "<email>\nSubject: A\n\nDear Ms Brandt,\n\nShort.\n\nKind regards,\nSam\n</email>"}]
    draft = {"to": "", "subject": "A", "body": "Dear Ms Brandt,\n\nShort.\n\nKind regards,\nSam"}
    assert (await client.post("/humanize", json=body(draft=draft))).json() == {"changed": False}


async def test_check(client):
    r = (await client.post("/check", json={"body": "I am thrilled to apply.", "context": None})).json()
    assert r == {"phrases": [{"text": "I am thrilled to", "index": 0}], "leaks": []}


async def test_email_from_text(client):
    r = (await client.post("/email-from-text", json={**body(), "text": "Dear Anna,\n\nHello.\n\nBest,\nSam"})).json()
    assert r["draft"] == {"to": "jobs@x.example", "subject": "", "body": "Dear Anna,\n\nHello.\n\nBest,\nSam"}
    assert (await client.post("/email-from-text", json={**body(), "text": "Just an answer."})).json() == {"draft": None}


async def test_page_plan(client):
    long_page = {**PAGE, "text": "x" * 50000}
    assert (await client.post("/page-plan", json={**body(), "page": long_page})).json() == {"limit": 30000, "byWindow": False}


async def test_file_read(client):
    files = {"file": ("Cover_letter_Siemens.docx", (FILES / "Cover_letter_Siemens.docx").read_bytes())}
    r = (await client.post("/files/read", files=files)).json()
    assert r["text"].startswith("Dear Mr Schmidt,")
    r = await client.post("/files/read", files={"file": ("photo.png", b"x" * 100, "image/png")})
    assert (r.status_code, r.json()["error"]["kind"]) == (422, "file")


async def test_ai_error_in_plain_words(client, model):
    model["replies"] = [llm.LlmError(status=401, body="invalid key")]
    r = await client.post("/chat", json=body())
    assert (r.status_code, r.json()["error"]) == (502, {"kind": "setup", "text": "Your API key wasn't accepted. Paste a valid key in Settings and press Save.", "openSettings": True})


async def test_no_settings(client, model):
    r = await client.post("/chat", json={**body(), "settings": {}})
    assert (r.status_code, r.json()["error"]["kind"]) == (400, "setup")


async def test_web_page_refused(client):
    r = await client.post("/check", json={"body": "x"}, headers={"Origin": "https://evil.example"})
    assert r.status_code == 403


async def test_extension_allowed(client):
    origin = "chrome-extension://" + "a" * 32
    r = await client.post("/check", json={"body": "x"}, headers={"Origin": origin})
    assert (r.status_code, r.headers.get("access-control-allow-origin")) == (200, origin)

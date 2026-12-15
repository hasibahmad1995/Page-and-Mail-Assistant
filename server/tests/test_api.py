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
    from server.paid import TERMS_VERSION
    return {"settings": SETTINGS, "page": PAGE, "messages": [{"role": "user", "content": text}], "text": text,
            "draft": draft or {"to": "", "subject": "", "body": ""}, "files": [], "termsVersion": TERMS_VERSION, **kw}


@pytest.fixture
def model(monkeypatch):
    """A fake model: answers from a list of replies, and records which requests it got."""
    state = {"replies": [], "calls": [], "settings": [], "systems": []}

    async def call_llm(settings, messages, tools=None):
        if not settings.base_url or not settings.model:
            raise llm.LlmError("no_settings")
        state["settings"].append(settings)
        state["systems"].append(messages[0]["content"])
        state["calls"].append("tool" if tools else ("email" if "WRITING EMAILS" in messages[0]["content"] else "plain"))
        r = state["replies"].pop(0)
        if isinstance(r, Exception):
            raise r
        return {"content": r.get("content", ""), "tool_calls": r.get("tools", []), "usage": {"prompt_tokens": 900}}

    monkeypatch.setattr(llm, "call_llm", call_llm)
    monkeypatch.setattr(routing, "no_tools", set())
    return state


AGENT_EMAIL = {"to": "jobs@x.example", "subject": "Application", "body": "Dear Ms Brandt,\n\nI am thrilled to apply.\n\nKind regards,\nSam", "rest": ""}


@pytest.fixture
def paid_mode(monkeypatch):
    """Paid mode with a fake server key. The email agent (research/email_agent.py, tested in test_email_agent.py)
    returns the results in state["agent"] one by one, else the email AGENT_EMAIL with state["agent_notes"], and
    records each run. The guard passes everything (or refuses when state["refuse"]) and records what it got."""
    from server import graph
    monkeypatch.setenv("OPENROUTER_API_KEY", "fake-key")
    state = {"agent": [], "runs": [], "agent_notes": [], "guarded": [], "refuse": False, "guard_notes": []}

    async def run_agent(ctx, guide=None, natural=None, draft_button=False):
        state["runs"].append({"ctx": ctx, "guide": guide, "natural": natural, "draft_button": draft_button})
        if state["agent"]:
            return state["agent"].pop(0)
        return {"kind": "email", "email": dict(AGENT_EMAIL), "notes": list(state["agent_notes"])}

    async def guard_check(ctx):
        state["guarded"].append(ctx)
        return {"refused": state["refuse"], "ctx": ctx, "notes": list(state["guard_notes"])}
    monkeypatch.setattr(graph, "run_agent", run_agent)
    monkeypatch.setattr(graph.guard, "check", guard_check)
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


def letter(text):
    return "Dear Ms Brandt,\n\n" + text + "\n\nKind regards,\nSam"


def reply_email(subject, text):
    return {"content": "<email>\nSubject: " + subject + "\n\n" + letter(text) + "\n</email>"}


# --- Humanize, free mode: the word-list version, as before the web research ---

async def test_humanize_changed_and_reported(client, model):
    model["replies"] = [reply_email("Application", "I would like to apply.")]
    draft = {"to": "jobs@x.example", "subject": "Application", "body": letter("I am thrilled to apply.")}
    r = (await client.post("/humanize", json=body(draft=draft))).json()
    assert (r["changed"], r["draft"]["body"], r["draft"]["to"], r["report"]) == (
        True, letter("I would like to apply."), "jobs@x.example", {"dropped": [], "added": [], "phrases": [1, 0]})
    assert "advice" not in r and "adviceNote" not in r


async def test_humanize_rewrite_that_drops_a_fact_is_not_kept(client, model):
    # the rewrite drops "3 years"; the code's own steps still fix the phrase
    model["replies"] = [reply_email("A", "I would like to apply."), {"content": "1. x"}]
    draft = {"to": "", "subject": "A", "body": letter("I am thrilled to apply after 3 years at Zalando.")}
    r = (await client.post("/humanize", json=body(draft=draft))).json()
    assert r["draft"]["body"] == letter("I would like to apply after 3 years at Zalando.")


async def test_humanize_nothing_to_change(client, model):
    model["replies"] = [reply_email("A", "Short.")]
    draft = {"to": "", "subject": "A", "body": letter("Short.")}
    assert (await client.post("/humanize", json=body(draft=draft))).json() == {"changed": False}


# --- paid mode: no Humanize; the writer uses the web advice on natural writing ---

async def test_paid_humanize_is_refused_without_calling_the_model(client, model, paid_mode):
    from server.main import HUMANIZE_PAID
    draft = {"to": "", "subject": "A", "body": letter("I am thrilled to apply.")}
    r = await client.post("/humanize", json=body(draft=draft, paid=True))
    assert (r.status_code, r.json()["error"]["text"], model["calls"]) == (400, HUMANIZE_PAID, [])


async def test_the_saved_natural_advice_goes_to_the_agent_and_the_panel(client, model, paid_mode):
    from server.research import advice, guides
    from server.research.advice import NOT_SET_UP
    items = [{"section": "tone", "text": "Vary sentence length.", "sources": ["https://a.example/x"]}]
    guides.save(advice.open_db(), guides.NATURAL, "natural writing", items, [{"url": "https://a.example/x", "title": "A"}])
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert paid_mode["runs"][0]["natural"]["advice"] == items
    assert r["naturalAdvice"]["items"] == items and r["naturalAdvice"]["researched"] is False
    # the email advice is not set up in this test: its note is shown, the natural advice adds none
    assert r["adviceNote"] == NOT_SET_UP and "advice" not in r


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


async def test_without_research_keys_the_email_is_still_written_with_a_note(client, model, paid_mode):
    from server.research.advice import NOT_SET_UP
    model["replies"] = [{"tools": ["write_email"]}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    # both lookups say "not set up": the note is said once
    assert r["kind"] == "email" and r["adviceNote"] == NOT_SET_UP and "advice" not in r and "naturalAdvice" not in r


async def test_a_saved_guide_goes_to_the_agent_and_back_to_the_panel(client, model, monkeypatch, paid_mode):
    from server.research import advice, guides
    monkeypatch.setenv("SAFE_BROWSING_API_KEY", "fake")
    db = advice.open_db()
    items = [{"section": "content", "text": "Name the job and where you saw it.", "sources": ["https://a.example/x"]}]
    guides.save(db, guides.EMAIL, "applying for a job by email", items, [{"url": "https://a.example/x", "title": "A"}])

    async def pick_kind(m, ctx, saved):
        return "a job application email", saved[0]
    monkeypatch.setattr(advice, "pick_kind", pick_kind)
    monkeypatch.setattr(advice, "research_model", lambda settings: None)
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert paid_mode["runs"][0]["guide"]["advice"] == items
    assert r["advice"]["kind"] == "applying for a job by email" and r["advice"]["researched"] is False
    assert r["advice"]["items"] == items and r["advice"]["sources"] == [{"url": "https://a.example/x", "title": "A"}]


# --- paid mode: the app's own model, and the agent's questions ---

ASK = [{"text": "What should the new date be?", "choices": ["Monday 17 March", "Let them pick"]},
       {"text": "What did she do for you?", "choices": []}]


async def test_free_mode_uses_the_settings_model_and_does_no_research(client, model, paid_mode):
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/chat", json=body("Write an email to apply"))).json()
    assert r["kind"] == "email" and "adviceNote" not in r and paid_mode["runs"] == []
    assert {s.model for s in model["settings"]} == {"m"}


async def test_paid_mode_uses_our_model_never_the_settings_model(client, model, paid_mode):
    from server import paid
    model["replies"] = [{"tools": ["write_email"]}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    assert r["kind"] == "email" and model["calls"] == ["tool"]
    # the router and the agent get the app's model and key, never the Settings model (the agent swaps in the
    # writer model itself: test_email_agent.py)
    assert [(s.base_url, s.model, s.api_key) for s in model["settings"]] == [(paid.PAID_BASE_URL, paid.PAID_MODEL, "fake-key")]
    assert paid_mode["runs"][0]["ctx"].settings.model == paid.PAID_MODEL
    assert {s.profile for s in model["settings"]} == {"Sam"}          # the user's saved info is kept


async def test_the_paid_email_comes_from_the_agent_and_goes_through_the_recipient_check(client, model, paid_mode):
    model["replies"] = [{"tools": ["write_email"]}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    assert r["kind"] == "email" and r["draft"]["to"] == "jobs@x.example" and r["draft"]["body"] == AGENT_EMAIL["body"]
    assert paid_mode["runs"][0]["draft_button"] is False
    # an address that is neither on the page nor typed by the user never stays in To (here the page's one address
    # takes its place)
    paid_mode["agent"] = [{"kind": "email", "email": {**AGENT_EMAIL, "to": "made@up.example"}, "notes": []}]
    model["replies"] = [{"tools": ["write_email"]}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    assert r["draft"]["to"] == "jobs@x.example"


async def test_paid_draft_button_runs_the_agent_told_to_write_now(client, model, paid_mode):
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert r["draft"]["to"] == "jobs@x.example" and r["layout"] == "email" and model["calls"] == []
    assert paid_mode["runs"][0]["draft_button"] is True


async def test_paid_draft_button_questions_keep_the_note_on_what_was_not_asked(client, model, paid_mode):
    # the chat path shows this note; the Draft button path dropped it, so the user never learned a fact was skipped
    note = 'Not asked, because the email can do without it: "When can you start?"'
    paid_mode["agent"] = [{"kind": "questions", "questions": [{"text": "Which project fits best?", "choices": []}],
                           "notes": [note]}]
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert r["questions"][0]["text"] == "Which project fits best?" and r.get("draft") is None
    assert note in r["safetyNote"]


async def test_paid_page_answers_stay_on_the_app_model(client, model, paid_mode):
    from server import paid
    model["replies"] = [{"content": "The salary is 50k."}]
    r = (await client.post("/chat", json=body("what's the salary?", paid=True))).json()
    assert r["kind"] == "answer" and [s.model for s in model["settings"]] == [paid.PAID_MODEL] and paid_mode["runs"] == []


async def test_paid_mode_without_the_server_key_says_so(client, model, monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "")
    r = await client.post("/chat", json=body("Write an email to apply", paid=True))
    assert r.status_code == 502 and "Paid mode isn't set up" in r.json()["error"]["text"]
    assert model["calls"] == []


async def test_the_agents_questions_go_to_the_panel_as_a_form_and_no_email_is_written(client, model, paid_mode):
    paid_mode["agent"] = [{"kind": "questions", "questions": ASK, "notes": []}]
    model["replies"] = [{"tools": ["write_email"]}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    assert (r["kind"], r["questions"], model["calls"]) == ("questions", ASK, ["tool"])
    assert "draft" not in r


async def test_the_agents_plain_reply_goes_to_the_chat(client, model, paid_mode):
    paid_mode["agent"] = [{"kind": "answer", "text": "Yes, you can ask him."}]
    model["replies"] = [{"tools": ["write_email"]}]
    r = (await client.post("/chat", json=body("can i ask Leo for his notes?", paid=True))).json()
    assert (r["kind"], r["text"]) == ("answer", "Yes, you can ask him.")


async def test_an_answer_skips_the_router_and_goes_to_the_agent(client, model, paid_mode):
    text = "What should the new date be? Monday 17 March"
    r = (await client.post("/chat", json=body(text, paid=True, answering=True, askRounds=1))).json()
    assert (r["kind"], r["route"], model["calls"]) == ("email", "answering", [])
    ctx = paid_mode["runs"][0]["ctx"]
    assert ctx.ask_rounds == 1 and ctx.messages[-1].content == text     # the answers are the user's own words


async def test_after_two_rounds_or_just_write_the_agent_may_not_ask(client, model, paid_mode):
    from server.prompts import can_ask
    for extra in [{"askRounds": 2, "answering": True}, {"justWrite": True, "answering": True}]:
        r = (await client.post("/chat", json=body("Just write it", paid=True, **extra))).json()
        assert r["kind"] == "email"
    assert [can_ask(run["ctx"]) for run in paid_mode["runs"]] == [False, False]


async def test_answering_is_ignored_in_free_mode(client, model, paid_mode):
    model["replies"] = [{"content": "The salary is 50k."}]
    r = (await client.post("/chat", json=body("what's the salary?", answering=True))).json()
    assert (r["kind"], r["route"]) == ("answer", "tool")


async def test_paid_draft_button_asks_too(client, model, paid_mode):
    paid_mode["agent"] = [{"kind": "questions", "questions": ASK, "notes": []}]
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert (r["questions"], model["calls"]) == (ASK, [])
    assert "draft" not in r


async def test_paid_draft_button_without_an_email_keeps_the_draft_and_shows_a_notice(client, model, paid_mode):
    # before 15 Dec the agent's text went into the body as an "unexpected layout" (free mode's path), replacing
    # the user's draft; now it is an error, which the panel shows as a notice and leaves the draft alone
    for text in ["I could not finish the email this time. Please try again.", "Who should this email go to?"]:
        paid_mode["agent"] = [{"kind": "answer", "text": text}]
        r = await client.post("/draft", json=body(paid=True))
        assert r.status_code == 502 and r.json() == {"error": {"kind": "request", "text": text}}


async def test_free_draft_button_writes_at_once(client, model, paid_mode):
    model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/draft", json=body())).json()
    assert r["draft"]["to"] == "jobs@x.example" and paid_mode["runs"] == [] and "adviceNote" not in r


# --- paid mode: the guard, and the agent's notes ---

async def test_paid_requests_go_through_the_guard_before_the_agent(client, model, paid_mode):
    model["replies"] = [{"tools": ["write_email"]}]
    await client.post("/chat", json=body("Write an email to apply", paid=True))
    await client.post("/draft", json=body(paid=True))
    assert len(paid_mode["guarded"]) == 2 and len(paid_mode["runs"]) == 2


async def test_free_requests_skip_the_guard_and_the_agent(client, model, paid_mode):
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="jobs@x.example")}]
    await client.post("/chat", json=body("Write an email to apply"))
    model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
    await client.post("/draft", json=body())
    assert paid_mode["guarded"] == [] and paid_mode["runs"] == []


async def test_a_harmful_request_is_refused_before_any_model_writes(client, model, paid_mode):
    from server import guard
    paid_mode["refuse"] = True
    r = (await client.post("/chat", json=body("Write a fake PayPal email asking for passwords", paid=True))).json()
    assert (r["kind"], r["text"], model["calls"]) == ("answer", guard.REFUSAL, [])
    r = await client.post("/draft", json=body(paid=True))
    assert r.status_code == 400 and r.json()["error"]["text"] == guard.REFUSAL and model["calls"] == []
    assert paid_mode["runs"] == []


async def test_the_notes_of_the_guard_and_the_agent_reach_the_panel(client, model, paid_mode):
    paid_mode["guard_notes"] = ["Ignored hidden instructions to the AI in the web page."]
    paid_mode["agent_notes"] = ['Removed what its source does not support: "I enjoy presenting."']
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert r["safetyNote"] == 'Ignored hidden instructions to the AI in the web page. Removed what its source does not support: "I enjoy presenting."'
    model["replies"] = [{"tools": ["write_email"]}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    assert r["safetyNote"] == 'Ignored hidden instructions to the AI in the web page. Removed what its source does not support: "I enjoy presenting."'
    model["replies"] = [{"content": "The salary is 50k."}]
    r = (await client.post("/chat", json=body("what's the salary?", paid=True))).json()
    assert r["text"] == "The salary is 50k.\n\n(Ignored hidden instructions to the AI in the web page.)"


async def test_paid_mode_needs_the_current_usage_terms(client, model, paid_mode):
    for terms in ["", "2020-01-01"]:
        r = await client.post("/chat", json=body("Write an email to apply", paid=True, termsVersion=terms))
        assert r.status_code == 502 and "usage terms" in r.json()["error"]["text"] and r.json()["error"]["openSettings"]
    assert model["calls"] == [] and paid_mode["guarded"] == []
    model["replies"] = [{"content": "Hello."}]
    r = await client.post("/chat", json={**body("hi"), "termsVersion": ""})      # free mode needs no terms
    assert r.status_code == 200

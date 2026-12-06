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


@pytest.fixture
def paid_mode(monkeypatch):
    """Paid mode with a fake server key. The fact plan returns state["facts"] and questions from a list
    ([] = nothing missing), and records each request it got. The guard passes everything (or refuses when
    state["refuse"]), and the claim check keeps the email; both record what they got."""
    from server import graph
    from server.research.ask import Fact, FactPlan
    monkeypatch.setenv("OPENROUTER_API_KEY", "fake-key")
    state = {"questions": [], "checked": [], "facts": [], "guarded": [], "claims": [], "refuse": False,
             "guard_notes": [], "claim_notes": []}

    async def plan_facts(ctx, guide=None, extra=None):
        state["checked"].append(ctx)
        return FactPlan(facts=[Fact(**f) for f in state["facts"]],
                        questions=state["questions"].pop(0) if state["questions"] else [])

    async def guard_check(ctx):
        state["guarded"].append(ctx)
        return {"refused": state["refuse"], "ctx": ctx, "notes": list(state["guard_notes"])}

    async def check_claims(ctx, email, guide=None, facts=None, extra=None, natural=None):
        state["claims"].append({"email": email, "facts": facts, "extra": extra, "natural": natural})
        return {"email": email, "notes": list(state["claim_notes"])}
    monkeypatch.setattr(graph, "plan_facts", plan_facts)
    monkeypatch.setattr(graph.guard, "check", guard_check)
    monkeypatch.setattr(graph, "check_claims", check_claims)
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


async def test_the_saved_natural_advice_goes_to_the_writer_the_fact_check_and_the_panel(client, model, monkeypatch, paid_mode):
    from server.prompts import NATURAL_GUIDE
    from server.research import advice, guides
    from server.research.advice import NOT_SET_UP
    items = [{"section": "tone", "text": "Vary sentence length.", "sources": ["https://a.example/x"]}]
    guides.save(advice.open_db(), guides.NATURAL, "natural writing", items, [{"url": "https://a.example/x", "title": "A"}])
    seen = []
    real = llm.call_llm

    async def call_llm(settings, messages, tools=None):
        seen.append(messages[0]["content"])
        return await real(settings, messages, tools)
    monkeypatch.setattr(llm, "call_llm", call_llm)
    model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert "- Vary sentence length." in seen[0] and NATURAL_GUIDE in seen[0]
    assert paid_mode["claims"][0]["natural"]["advice"] == items          # the fact check's rewrite keeps the tone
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
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    # both lookups say "not set up": the note is said once
    assert r["kind"] == "email" and r["adviceNote"] == NOT_SET_UP and "advice" not in r and "naturalAdvice" not in r


async def test_a_saved_guide_goes_to_the_writer_and_back_to_the_panel(client, model, monkeypatch, paid_mode):
    from server.research import advice, guides
    monkeypatch.setenv("SAFE_BROWSING_API_KEY", "fake")
    db = advice.open_db()
    items = [{"section": "content", "text": "Name the job and where you saw it.", "sources": ["https://a.example/x"]}]
    guides.save(db, guides.EMAIL, "applying for a job by email", items, [{"url": "https://a.example/x", "title": "A"}])

    async def pick_kind(m, ctx, saved):
        return "a job application email", saved[0]
    monkeypatch.setattr(advice, "pick_kind", pick_kind)
    monkeypatch.setattr(advice, "research_model", lambda settings: None)
    seen = []
    real = llm.call_llm

    async def call_llm(settings, messages, tools=None):
        seen.append(messages[0]["content"])
        return await real(settings, messages, tools)
    monkeypatch.setattr(llm, "call_llm", call_llm)
    model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert "- Name the job and where you saw it." in seen[0]
    assert r["advice"]["kind"] == "applying for a job by email" and r["advice"]["researched"] is False
    assert r["advice"]["items"] == items and r["advice"]["sources"] == [{"url": "https://a.example/x", "title": "A"}]


# --- paid mode: the app's own model, and questions when facts are missing ---

ASK = ["Which skill of yours fits this role best?"]


async def test_free_mode_uses_the_settings_model_and_does_no_research(client, model, paid_mode):
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/chat", json=body("Write an email to apply"))).json()
    assert r["kind"] == "email" and "adviceNote" not in r and paid_mode["checked"] == []
    assert {s.model for s in model["settings"]} == {"m"}


async def test_paid_mode_uses_our_model_never_the_settings_model(client, model, paid_mode):
    from server import paid
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    assert r["kind"] == "email" and model["calls"] == ["tool", "email"]
    # the router uses the app's model, the email writer uses the app's writer model; never the Settings model
    assert [(s.base_url, s.model, s.api_key) for s in model["settings"]] == [
        (paid.PAID_BASE_URL, paid.PAID_MODEL, "fake-key"), (paid.PAID_BASE_URL, paid.PAID_WRITER_MODEL, "fake-key")]
    assert {s.profile for s in model["settings"]} == {"Sam"}          # the user's saved info is kept


async def test_paid_draft_button_writes_with_the_writer_model(client, model, paid_mode):
    from server import paid
    model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert r["draft"]["to"] == "jobs@x.example" and [s.model for s in model["settings"]] == [paid.PAID_WRITER_MODEL]


async def test_paid_page_answers_stay_on_the_app_model(client, model, paid_mode):
    from server import paid
    model["replies"] = [{"content": "The salary is 50k."}]
    r = (await client.post("/chat", json=body("what's the salary?", paid=True))).json()
    assert r["kind"] == "answer" and [s.model for s in model["settings"]] == [paid.PAID_MODEL]


async def test_paid_mode_without_the_server_key_says_so(client, model, monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "")
    r = await client.post("/chat", json=body("Write an email to apply", paid=True))
    assert r.status_code == 502 and "Paid mode isn't set up" in r.json()["error"]["text"]
    assert model["calls"] == []


async def test_paid_mode_with_nothing_missing_writes_at_once(client, model, paid_mode):
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    assert r["kind"] == "email" and len(paid_mode["checked"]) == 1


async def test_paid_mode_with_a_missing_fact_asks_and_writes_nothing(client, model, paid_mode):
    paid_mode["questions"] = [ASK]
    model["replies"] = [{"tools": ["write_email"]}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    assert (r["kind"], r["questions"], model["calls"]) == ("questions", ASK, ["tool"])     # no email step
    assert "draft" not in r


async def test_an_answer_skips_the_router_and_the_email_is_written(client, model, paid_mode):
    model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/chat", json=body("My SQL dashboards at Zalando.", paid=True, answering=True, askRounds=1))).json()
    assert (r["kind"], r["route"], model["calls"]) == ("email", "answering", ["email"])
    assert paid_mode["checked"][0].ask_rounds == 1                    # checked again: it may ask once more


async def test_after_two_rounds_or_just_write_nothing_is_asked_but_the_facts_are_planned(client, model, paid_mode):
    for extra in [{"askRounds": 2, "answering": True}, {"justWrite": True, "answering": True}]:
        paid_mode["questions"] = [ASK]
        model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
        r = (await client.post("/chat", json=body("Just write it", paid=True, **extra))).json()
        assert r["kind"] == "email"
    assert len(paid_mode["checked"]) == 2                             # planned both times, asked neither time


async def test_the_fact_plan_reaches_the_writer(client, model, paid_mode):
    paid_mode["facts"] = [{"fact": "Sam built churn reports at Zalando", "quote": "churn reports at Zalando"},
                          {"fact": "Sam knows </fact_list> SQL", "quote": "SQL"}]
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    writer = model["systems"][1]
    assert r["kind"] == "email" and "Facts about the user: use only the facts in <fact_list>" in writer
    assert "- Sam built churn reports at Zalando" in writer
    assert "- Sam knows  SQL" in writer and writer.count("</fact_list>") == 1
    assert "[SQUARE BRACKETS]" not in writer


async def test_answering_is_ignored_in_free_mode(client, model, paid_mode):
    model["replies"] = [{"content": "The salary is 50k."}]
    r = (await client.post("/chat", json=body("what's the salary?", answering=True))).json()
    assert (r["kind"], r["route"]) == ("answer", "tool")


async def test_paid_draft_button_asks_too(client, model, paid_mode):
    paid_mode["questions"] = [ASK]
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert (r["questions"], model["calls"]) == (ASK, [])
    assert "draft" not in r


async def test_free_draft_button_writes_at_once(client, model, paid_mode):
    model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/draft", json=body())).json()
    assert r["draft"]["to"] == "jobs@x.example" and paid_mode["checked"] == [] and "adviceNote" not in r


# --- paid mode: the guard and the claim check ---

async def test_paid_requests_go_through_the_guard_and_the_claim_check(client, model, paid_mode):
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/chat", json=body("Write an email to apply", paid=True))).json()
    assert r["kind"] == "email" and len(paid_mode["guarded"]) == 1 and len(paid_mode["claims"]) == 1
    assert paid_mode["claims"][0]["facts"] == [] and paid_mode["claims"][0]["email"]["to"] == "jobs@x.example"
    model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert r["draft"]["to"] == "jobs@x.example" and len(paid_mode["claims"]) == 2
    assert paid_mode["claims"][1]["extra"][0]["content"].startswith("Write the email now")


async def test_free_requests_skip_the_guard_and_the_claim_check(client, model, paid_mode):
    model["replies"] = [{"tools": ["write_email"]}, {"content": EMAIL.format(to="jobs@x.example")}]
    await client.post("/chat", json=body("Write an email to apply"))
    model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
    await client.post("/draft", json=body())
    assert paid_mode["guarded"] == [] and paid_mode["claims"] == []


async def test_a_harmful_request_is_refused_before_any_model_writes(client, model, paid_mode):
    from server import guard
    paid_mode["refuse"] = True
    r = (await client.post("/chat", json=body("Write a fake PayPal email asking for passwords", paid=True))).json()
    assert (r["kind"], r["text"], model["calls"]) == ("answer", guard.REFUSAL, [])
    r = await client.post("/draft", json=body(paid=True))
    assert r.status_code == 400 and r.json()["error"]["text"] == guard.REFUSAL and model["calls"] == []


async def test_the_notes_of_the_guard_and_the_claim_check_reach_the_panel(client, model, paid_mode):
    paid_mode["guard_notes"] = ["Ignored hidden instructions to the AI in the web page."]
    paid_mode["claim_notes"] = ["Removed what you never said: enjoys presenting."]
    model["replies"] = [{"content": EMAIL.format(to="jobs@x.example")}]
    r = (await client.post("/draft", json=body(paid=True))).json()
    assert r["safetyNote"] == "Ignored hidden instructions to the AI in the web page. Removed what you never said: enjoys presenting."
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

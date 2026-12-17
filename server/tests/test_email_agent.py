"""The email agent (research/email_agent.py) and the judge of its proof (research/proof_judge.py), with a scripted
model and a fake judge (no AI needed)."""
import httpx
import openai
import pytest
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult

from server import llm, paid
from server.models import Draft, Page
from server.research import claims, email_agent, proof_judge
from server.research.proof_judge import Need, Needs, Ruling, Rulings

from .conftest import make_ctx

ASKED = "hey can u write to Dana Holt and move our monday 3pm mtg to thurs? i'm stuck at the Lyon office till wed"
PAGE = {"title": "t", "url": "u", "text": "Dana Holt, project lead. Office hours on Fridays.", "emails": []}
BODY = "Dear Dana,\n\nI'm stuck at the Lyon office, so I can't make our Monday 3pm meeting.\n\nThanks,\nSam"
# the sentences: 1 "Dear Dana,"  2 "I'm stuck at the Lyon office, so I can't make our Monday 3pm meeting."
#                3 "Thanks,"  4 "Sam"
GOOD = [{"n": 1, "no_proof": True}, {"n": 2, "quotes": ["stuck at the Lyon office", "our monday 3pm mtg"]},
        {"n": 3, "no_proof": True}, {"n": 4, "no_proof": True}]


def ctx(**kw):
    c = make_ctx(page=PAGE, settings={"baseUrl": paid.PAID_BASE_URL, "model": paid.PAID_MODEL, "apiKey": "k"},
                 messages=[{"role": "user", "content": ASKED}])
    return c.model_copy(update={"paid": True, **kw})


def call(name, **args):
    return {"name": name, "args": args}


class ScriptModel(BaseChatModel):
    """Plays its script: a dict is a tool call, a string a plain reply, an exception is raised; after the script it
    replies DONE (code sends a plain reply back once, asking for a tool). It records the tools it was given and the
    messages of every call."""
    script: list = []
    tools: list = []
    seen: list = []

    @property
    def _llm_type(self):
        return "script"

    def bind_tools(self, tools, **kw):
        self.tools.append(sorted(getattr(t, "name", None) or t["function"]["name"] for t in tools))
        return self

    def _generate(self, messages, stop=None, run_manager=None, **kw):
        self.seen.append(messages)
        step = self.script.pop(0) if self.script else "DONE"
        if isinstance(step, Exception):
            raise step
        if isinstance(step, str):
            msg = AIMessage(content=step)
        else:
            msg = AIMessage(content="", tool_calls=[{**step, "id": f"c{len(self.seen)}", "type": "tool_call"}])
        return ChatResult(generations=[ChatGeneration(message=msg)])


def rulings_for(needs=(), more=None):
    """A fake judge: the sentence numbers in needs need proof; more = {n: why} say more than their proof."""
    seen = []

    async def judge(c, sentences, proofs):
        seen.append({"sentences": sentences, "proofs": proofs})
        if more == "fail":
            return None
        return {i: Ruling(n=i, needs_proof=i in needs, says_more=i in (more or {}), why=(more or {}).get(i, ""))
                for i in range(1, len(sentences) + 1)}
    judge.seen = seen
    return judge


RUN = {}


@pytest.fixture(autouse=True)
def keep_messages(monkeypatch):
    """Keeps the messages of the agent's last run: code ends the run itself, so the model never sees the last
    tool result."""
    make = email_agent.create_agent

    def create_agent(*a, **kw):
        agent = make(*a, **kw)
        run = agent.ainvoke

        async def ainvoke(*x, **y):
            out = await run(*x, **y)
            RUN["messages"] = out["messages"]
            return out
        agent.ainvoke = ainvoke
        return agent
    monkeypatch.setattr(email_agent, "create_agent", create_agent)


def tool_results(model):
    """The texts code sent back to the model, in order."""
    return [m.content for m in RUN["messages"] if m.type == "tool"]


def needs_for(drop=()):
    """A fake question judge: every question is needed except those whose text is in drop."""
    seen = []

    async def need(texts):
        seen.append(texts)
        return ({i for i, t in enumerate(texts, 1) if t not in drop},
                {i: "only adds detail" for i, t in enumerate(texts, 1) if t in drop})
    need.seen = seen
    return need


def subject_for(text="Monday", notes=()):
    """A fake subject writer: returns text and notes, and records the bodies it was given."""
    seen = []

    async def subject(body):
        seen.append(body)
        return text, list(notes)
    subject.seen = seen
    return subject


async def run(script, judge=None, c=None, draft_button=False, need=None, subject=None):
    """Without c the user pressed "Just write it", so the agent may write without list_facts first."""
    model = ScriptModel(script=script)
    judge = judge or rulings_for()
    r = await email_agent.run_agent(c or ctx(just_write=True), draft_button=draft_button, model=model, judge=judge,
                                    need=need or needs_for(), subject=subject or subject_for())
    return r, model, judge


DANA = "dana.holt@corvex.example"


# fact 1 is in the user's words, 2 on the page, 3 nowhere
FACTS = [{"fact": "stuck in Lyon", "quote": "stuck at the Lyon office"},
         {"fact": "her role", "quote": "Dana Holt, project lead"}, {"fact": "the new time", "quote": ""}]


# --- writing and proving ---

async def test_a_proven_email_is_accepted():
    r, model, judge = await run([call("submit_email", to="", body=BODY),
                                 call("back_sentences", items=GOOD), "DONE"])
    assert r == {"kind": "email", "email": {"to": "", "subject": "Monday", "body": BODY, "rest": ""}, "notes": []}
    assert "1. Dear Dana," in tool_results(model)[0] and tool_results(model)[1].startswith("Accepted.")
    assert len(model.seen) == 2                                  # no model call just to reply DONE
    # the judge sees every sentence, and where each quote was found
    assert judge.seen[0]["proofs"][2] == [("stuck at the Lyon office", "user"), ("our monday 3pm mtg", "user")]


async def test_the_subject_is_written_from_the_final_body_and_its_notes_are_kept():
    """Hasib, 17 Dec 2026: the body first, then the subject from it. After a removal, from the shortened body."""
    sub = subject_for("Our Monday meeting", notes=["a subject note"])
    r, model, _ = await run([call("submit_email", body=BODY), call("back_sentences", items=GOOD)], subject=sub)
    assert sub.seen == [BODY] and r["email"]["subject"] == "Our Monday meeting"
    assert r["notes"] == ["a subject note"]
    assert "subject" not in model.tools[0] and "subject" not in str(email_agent.Email.model_json_schema())


async def test_after_a_removal_the_subject_is_written_from_the_shortened_body():
    sub = subject_for()
    more = {2: "the meeting is not in the proof"}
    r, _, _ = await run([call("submit_email", body=BODY), call("back_sentences", items=GOOD),
                         call("submit_email", body=BODY), call("back_sentences", items=GOOD)],
                        judge=rulings_for(more=more), subject=sub)
    assert "Monday 3pm" not in r["email"]["body"] and sub.seen == [r["email"]["body"]]


async def test_no_subject_is_written_when_the_agent_asks_instead():
    sub = subject_for()
    r, _, _ = await run([call("list_facts", facts=FACTS), call("ask_user", questions=[{"fact": 3, "text": "When?"}])],
                        c=ctx(), subject=sub)
    assert r["kind"] == "questions" and sub.seen == []


async def test_an_email_without_a_to_is_accepted_with_an_empty_to():
    r, model, _ = await run([call("submit_email", body=" " + BODY + " "), call("back_sentences", items=GOOD)])
    assert r["email"]["to"] == "" and r["email"]["body"] == BODY             # spaces stripped by the Email model
    assert len(model.seen) == 2                                              # no error, no extra call


async def test_a_to_that_is_not_one_address_goes_back_to_the_agent():
    r, model, _ = await run([call("submit_email", to="Prof Dalgaard", body=BODY),
                             call("submit_email", to="dana.holt@lyon.example.com", body=BODY),
                             call("back_sentences", items=GOOD)])
    assert "give one email address" in tool_results(model)[0]
    assert r["email"]["to"] == "dana.holt@lyon.example.com"


async def test_an_empty_body_goes_back_to_the_agent():
    r, model, _ = await run([call("submit_email", body="  "),
                             call("submit_email", body=BODY), call("back_sentences", items=GOOD)])
    assert "body" in tool_results(model)[0] and "1. Dear Dana," in tool_results(model)[1]
    assert r["kind"] == "email"


def test_the_email_model_checks_the_form_of_the_address():
    ok = ["", "a@b.co", " dana.holt@lyon.example.com "]
    bad = ["Prof Dalgaard", "a@b", "a@@b.co", "@b.co", "a b@c.co", "a@b.co, c@d.co"]
    assert all(email_agent.Email(to=t, body="b") for t in ok)
    for t in bad:
        with pytest.raises(ValueError):
            email_agent.Email(to=t, body="b")


async def test_a_quote_code_cannot_find_goes_back_to_the_agent_and_the_fix_is_accepted():
    bad = [{**GOOD[0]}, {"n": 2, "quotes": ["I am stuck in Lyon all week"]}, GOOD[2], GOOD[3]]
    r, model, judge = await run([call("submit_email", to="", body=BODY),
                                 call("back_sentences", items=bad),
                                 call("submit_email", to="", body=BODY),
                                 call("back_sentences", items=GOOD), "DONE"])
    said = tool_results(model)
    assert "sentence 2: its quotes were not found in the user's words or the page" in said[1]
    assert r["kind"] == "email" and r["notes"] == []
    assert len(judge.seen) == 1        # a try that code already fails costs no judge call


async def test_a_number_no_source_has_fails_even_with_good_quotes():
    body = BODY.replace("Monday 3pm", "Monday 4pm")
    r, model, _ = await run([call("submit_email", to="", body=body),
                             call("back_sentences", items=GOOD), call("submit_email", to="", body=BODY),
                             call("back_sentences", items=GOOD), "DONE"])
    assert "sentence 2: it has a number that is not in the user's words or the page" in tool_results(model)[1]
    assert r["email"]["body"] == BODY


async def test_a_sentence_without_an_item_fails():
    r, model, _ = await run([call("submit_email", to="", body=BODY),
                             call("back_sentences", items=GOOD[:3]), call("submit_email", to="", body=BODY),
                             call("back_sentences", items=GOOD), "DONE"])
    assert "sentence 4: no item was given for it" in tool_results(model)[1] and r["kind"] == "email"


async def test_the_judge_fails_a_no_proof_sentence_that_needs_proof_and_code_removes_it_after_two_tries():
    body = BODY.replace("Thanks,", "Happy to share my notes with you another time.\n\nThanks,")
    items = GOOD[:2] + [{"n": 3, "no_proof": True}, {"n": 4, "no_proof": True}, {"n": 5, "no_proof": True}]
    judge = rulings_for(needs={3})
    r, model, _ = await run([call("submit_email", to="", body=body), call("back_sentences", items=items),
                             call("submit_email", to="", body=body), call("back_sentences", items=items),
                             "DONE"], judge=judge)
    said = tool_results(model)
    assert "sentence 3: it tells the reader something, or commits the user to something, and has no quotes" in said[1]
    assert said[3].startswith("Code removed the failing sentences.")
    assert r["email"]["body"] == BODY
    assert r["notes"] == [email_agent.NOTE_REMOVED + '"Happy to share my notes with you another time."']


async def test_the_judge_fails_a_sentence_that_says_more_than_its_quotes():
    judge = rulings_for(more={2: "the meeting time"})
    r, model, _ = await run([call("submit_email", to="", body=BODY), call("back_sentences", items=GOOD),
                             call("submit_email", to="", body=BODY), call("back_sentences", items=GOOD),
                             "DONE"], judge=judge)
    assert "sentence 2: it says more than its quotes: the meeting time" in tool_results(model)[1]
    assert r["notes"][0].startswith(email_agent.NOTE_REMOVED)


async def test_on_the_last_try_the_judge_also_rules_on_what_code_passed():
    bad = [GOOD[0], {"n": 2, "quotes": ["nowhere at all here"]}, GOOD[2], GOOD[3]]
    judge = rulings_for(needs={1})
    r, model, _ = await run([call("submit_email", to="", body=BODY), call("back_sentences", items=bad),
                             call("submit_email", to="", body=BODY), call("back_sentences", items=bad),
                             "DONE"], judge=judge)
    assert len(judge.seen) == 1                                       # the first try: code failed, no judge call
    assert "Dear Dana," not in r["email"]["body"] and "Lyon" not in r["email"]["body"]


async def test_when_the_judge_cannot_run_the_email_is_kept_with_a_note():
    r, _, _ = await run([call("submit_email", to="", body=BODY), call("back_sentences", items=GOOD),
                         "DONE"], judge=rulings_for(more="fail"))
    assert r["kind"] == "email" and r["notes"] == [email_agent.NOTE_UNJUDGED]


async def test_find_source_says_where_words_are():
    r, model, _ = await run([call("find_source", quote="stuck at the Lyon office"),
                             call("find_source", quote="Office hours on Fridays"),
                             call("find_source", quote="I love Lyon a lot"), "Sorry, I can't write this one.",
                             "Sorry, I can't write this one."])
    assert tool_results(model) == ["found in the user's words", "found on the web page", "not found"]
    assert model.seen[-1][-1].content == email_agent.NUDGE                  # sent back once, then the answer counts
    assert r == {"kind": "answer", "text": "Sorry, I can't write this one."}


# --- asking and answering ---

async def test_list_facts_says_what_is_found_where_and_what_is_missing():
    facts = FACTS + [{"fact": "a guess", "quote": "I love Lyon a lot"}]
    _, model, _ = await run([call("list_facts", facts=facts), "DONE"], c=ctx())
    assert tool_results(model)[0] == (
        "1. stuck in Lyon: found in the user's words\n2. her role: found in the web page\n3. the new time: missing\n"
        "4. a guess: the quote was not found\nFor a quote that was not found or is too short, copy the exact words "
        "(at least 3) and call list_facts again, or leave its quote empty if the fact is not there.")


async def test_asking_or_writing_before_list_facts_is_refused():
    _, model, _ = await run([call("ask_user", questions=[{"fact": 1, "text": "When?"}]),
                             call("submit_email", to="", body=BODY), "DONE"], c=ctx())
    assert tool_results(model) == ["Call list_facts first."] * 2


async def test_the_agent_asks_only_for_missing_facts_and_stops():
    questions = [{"fact": 3, "text": "What should the new time be?", "choices": ["10am", "Let her pick"]},
                 {"fact": 3, "text": "  "}, {"fact": 1, "text": "Where are you stuck?"}, {"fact": 9, "text": "Why?"},
                 {"fact": 3, "text": "A"}, {"fact": 3, "text": "B"}, {"fact": 3, "text": "C"}]
    r, model, _ = await run([call("list_facts", facts=FACTS), call("ask_user", questions=questions),
                             call("submit_email", to="", body=BODY), "DONE"], c=ctx())
    assert r == {"kind": "questions", "questions": [
        {"text": "What should the new time be?", "choices": ["10am", "Let her pick"]},
        {"text": "A", "choices": []}, {"text": "B", "choices": []}], "notes": []}   # empty, found or unknown facts
    # dropped, at most 3
    assert tool_results(model)[1:] == ["The questions were sent to the user. Reply with DONE."]
    assert len(model.seen) == 2                                  # code ends the run: no more model calls


async def test_a_second_list_adds_to_the_first_and_an_early_refused_question_does_not_use_up_asking():
    r, model, _ = await run([call("ask_user", questions=[{"fact": 1, "text": "When?"}]),
                             call("list_facts", facts=FACTS),
                             call("list_facts", facts=[{"fact": "her address", "quote": ""}]),
                             call("ask_user", questions=[{"fact": 3, "text": "What new time?"},
                                                         {"fact": 4, "text": "What is her address?"}])], c=ctx())
    assert tool_results(model)[2] == "4. her address: missing"           # numbers go on from the first list
    assert [q["text"] for q in r["questions"]] == ["What new time?", "What is her address?"]


async def test_with_no_question_left_the_agent_is_told_to_write():
    r, model, _ = await run([call("list_facts", facts=FACTS),
                             call("ask_user", questions=[{"fact": 1, "text": "Where are you stuck?"}, {"fact": 3, "text": " "}]),
                             call("submit_email", to=DANA, body=BODY), call("back_sentences", items=GOOD),
                             "DONE"], c=ctx())
    assert tool_results(model)[1].startswith("No question was sent: each question must ask for a missing fact")
    assert r["kind"] == "email"


async def test_the_judge_drops_questions_the_email_can_do_without():
    asks = [{"fact": 3, "text": "What should the new time be?"}, {"fact": 3, "text": "How urgent is it?"}]
    need = needs_for(drop={"How urgent is it?"})
    r, model, _ = await run([call("list_facts", facts=FACTS), call("ask_user", questions=asks), "DONE"], c=ctx(), need=need)
    assert need.seen == [["What should the new time be?", "How urgent is it?"]]
    assert r == {"kind": "questions", "questions": [{"text": "What should the new time be?", "choices": []}],
                 "notes": ['Not asked, because the email can do without it: "How urgent is it?" (only adds detail)']}
    assert tool_results(model)[1] == ("The questions were sent to the user (not these, which the email does not "
                                      "need: How urgent is it?). Reply with DONE.")
    # when the judge drops them all, the agent is told to write
    r, model, _ = await run([call("list_facts", facts=FACTS), call("ask_user", questions=asks[1:]),
                             call("submit_email", to=DANA, body=BODY), call("back_sentences", items=GOOD),
                             "DONE"], c=ctx(), need=need)
    assert tool_results(model)[1].startswith("No question was sent: the email can do its job without these answers.")
    assert r["kind"] == "email"


async def test_after_just_write_or_two_rounds_the_agent_has_no_list_or_ask_tool():
    for c in [ctx(), ctx(just_write=True), ctx(ask_rounds=2)]:
        _, model, _ = await run(["DONE"], c=c)
        can = not c.just_write and c.ask_rounds < 2
        assert ("ask_user" in model.tools[0], "list_facts" in model.tools[0]) == (can, can)


async def test_a_plain_reply_is_an_answer_and_done_alone_is_not():
    r, model, _ = await run(["Yes, you can ask him for his notes.", "Yes, you can ask him for his notes."])
    assert r == {"kind": "answer", "text": "Yes, you can ask him for his notes."} and len(model.seen) == 2
    r, _, _ = await run(["DONE"])
    assert r == {"kind": "answer", "text": email_agent.NOTE_UNFINISHED}


async def test_the_draft_button_tells_the_agent_to_write_now():
    _, model, _ = await run(["DONE"], draft_button=True)
    assert model.seen[0][-1].content == email_agent.DRAFT_ASK
    assert "Deliver it with the tools" in model.seen[0][0].content           # the system text is the agent's rules


async def test_the_agent_uses_the_writer_model_and_service_errors_are_plain(monkeypatch):
    seen = []

    def chat_model(settings, tools=None, **options):
        seen.append(settings)
        return ScriptModel(script=[openai.APIConnectionError(request=httpx.Request("POST", "https://x.example"))])
    monkeypatch.setattr(llm, "chat_model", chat_model)
    with pytest.raises(llm.LlmError) as e:
        await email_agent.run_agent(ctx(), judge=rulings_for())
    assert e.value.code == "network" and (seen[0].model, seen[0].api_key) == (paid.PAID_WRITER_MODEL, "k")


# --- the judge ---

def test_the_judge_sees_each_sentence_with_its_proof_and_where_it_was_found():
    text = proof_judge.listing(["Dear Dana,", "I'm stuck in Lyon."], {2: [("stuck at the Lyon office", "user")]})
    assert text == '1. Dear Dana,\n2. I\'m stuck in Lyon.\n   proof (user): "stuck at the Lyon office"'
    rule = proof_judge.JUDGE_INSTRUCTION
    assert "A question or a request needs proof only when it carries a specific\n  detail" in rule
    assert "would fit any email of this kind\n  without changing a word" in rule
    assert "never by the\n  web page" in rule
    assert "A question or a request says more only when it asks for a specific detail" in rule
    assert "or if the answer is the main thing the\nemail asks for or tells" in proof_judge.NEED_INSTRUCTION


async def test_the_judge_uses_the_judge_model_and_a_failed_call_is_none(monkeypatch):
    seen = []

    class Fake:
        def __init__(self, out):
            self.out = out

        def with_structured_output(self, schema):
            return self

        async def ainvoke(self, messages):
            seen.append(messages[0]["content"])
            if isinstance(self.out, Exception):
                raise self.out
            return self.out

    outs = [Rulings(items=[Ruling(n=1, needs_proof=False), Ruling(n=1, needs_proof=True), Ruling(n=9, needs_proof=True)]),
            ValueError("bad"),
            Needs(items=[Need(n=1, needed=True), Need(n=2, needed=False, why="only adds detail"), Need(n=2, needed=True)]),
            ValueError("bad")]
    models = []

    def research_model(settings):
        models.append(settings.model)
        return Fake(outs.pop(0))
    monkeypatch.setattr(proof_judge, "research_model", research_model)
    r = await proof_judge.judge(ctx(), ["Dear Dana,"], {})
    assert list(r) == [1] and r[1].needs_proof is False                # the first ruling counts; 9 is not a sentence
    assert await proof_judge.judge(ctx(), ["Dear Dana,"], {}) is None
    qs = ["New time?", "How urgent?", "Your role?"]
    assert await proof_judge.needed(ctx(), qs) == ({1, 3}, {2: "only adds detail"})   # the first ruling counts;
    assert await proof_judge.needed(ctx(), qs) == ({1, 2, 3}, {})    # no ruling keeps it; a failed call keeps all
    assert models == [paid.PAID_JUDGE_MODEL] * 4 and "1. Dear Dana," in seen[0]
    assert ASKED in seen[2] and "2. How urgent?" in seen[2]


async def test_the_writer_thinks_low(monkeypatch):
    """GLM's hidden thinking was most of the time; "low" is sent to OpenRouter with every agent call."""
    made = {}

    def chat_model(settings, tools=None, **options):
        made.update(model=settings.model, **options)
        return ScriptModel(script=[call("submit_email", body=BODY),
                                   call("back_sentences", items=GOOD)])
    monkeypatch.setattr(email_agent.llm, "chat_model", chat_model)
    r = await email_agent.run_agent(ctx(just_write=True), judge=rulings_for(), need=needs_for(), subject=subject_for())
    assert r["kind"] == "email"
    assert made == {"model": paid.PAID_WRITER_MODEL, "extra_body": {"reasoning": {"effort": "low"}}}


# --- quotes that are too short ---

def test_too_short_means_the_words_are_there_but_fewer_than_3():
    text = "the wire is stuck at Pacific Trust, ref 55019, can someone check"
    assert claims.too_short("ref 55019", text) and not claims.found_in("ref 55019", text)
    assert not claims.too_short("ref 55019 can", text) and claims.found_in("ref 55019 can", text)
    assert not claims.too_short("ref 55020", text)                      # not there at all: not found


async def test_the_agent_is_told_a_quote_is_too_short_not_that_it_is_missing():
    items = [{"n": 1, "no_proof": True}, {"n": 2, "quotes": ["Lyon office", "our monday 3pm mtg"]},
             {"n": 3, "no_proof": True}, {"n": 4, "no_proof": True}]
    _, model, _ = await run([call("find_source", quote="Lyon office"),
                             call("list_facts", facts=[{"fact": "where", "quote": "Lyon office"}]),
                             call("submit_email", to=DANA, body=BODY),
                             call("back_sentences", items=items), "DONE"], c=ctx())
    got = tool_results(model)
    assert got[0] == email_agent.SHORT
    assert got[1].startswith("1. where: the quote is too short: copy at least 3 words")
    assert "sentence 2: a quote is too short: copy at least 3 words" in got[3]


# --- an empty To: code looks for an address before the agent may leave it empty ---

async def test_an_empty_to_with_an_address_on_the_page_is_sent_back_once():
    c = ctx(page=Page(**{**PAGE, "emails": [DANA]}))
    r, model, _ = await run([call("list_facts", facts=FACTS[:2]),
                             call("submit_email", body=BODY),
                             call("submit_email", to=DANA, body=BODY),
                             call("back_sentences", items=GOOD)], c=c)
    assert tool_results(model)[1] == (
        "The To is empty. These addresses were found in the user's words or on the page: dana.holt@corvex.example. "
        "Use one as to only if it belongs to the person this email is sent to; otherwise call submit_email again "
        "with an empty to.")
    assert r["email"]["to"] == DANA


async def test_an_empty_to_with_no_address_anywhere_makes_code_ask_the_user():
    need = needs_for()
    r, model, _ = await run([call("list_facts", facts=FACTS[:2]), call("submit_email", body=BODY)],
                            c=ctx(), need=need)
    assert need.seen == [[email_agent.ASK_TO]]
    assert r == {"kind": "questions", "questions": [{"text": "What email address should this email go to?",
                                                     "choices": []}], "notes": []}
    assert len(model.seen) == 2                                        # the run ends with the question


async def test_an_empty_to_is_kept_when_the_email_needs_no_address_or_the_user_was_asked_before():
    # the question judge finds no address is needed (an out-of-office reply): the email goes on, no extra call
    r, model, _ = await run([call("list_facts", facts=FACTS[:2]), call("submit_email", body=BODY),
                             call("back_sentences", items=GOOD)], c=ctx(), need=needs_for(drop={email_agent.ASK_TO}))
    assert r["kind"] == "email" and r["email"]["to"] == "" and len(model.seen) == 3
    # the user already had questions for this email (and may have skipped the address): not asked again
    need = needs_for()
    r, model, _ = await run([call("list_facts", facts=FACTS[:2]), call("submit_email", body=BODY),
                             call("back_sentences", items=GOOD)], c=ctx(ask_rounds=1), need=need)
    assert r["kind"] == "email" and r["email"]["to"] == "" and need.seen == []


# --- 11 Dec fixes ---

async def test_a_dropped_question_is_shown_to_the_user_when_the_email_is_written():
    asks = [{"fact": 3, "text": "How urgent is it?"}]
    r, _, _ = await run([call("list_facts", facts=FACTS), call("ask_user", questions=asks),
                         call("submit_email", to=DANA, body=BODY), call("back_sentences", items=GOOD)],
                        c=ctx(), need=needs_for(drop={"How urgent is it?"}))
    assert r["kind"] == "email"
    assert r["notes"] == ['Not asked, because the email can do without it: "How urgent is it?" (only adds detail)']


async def test_a_question_in_plain_text_is_sent_back_once_to_use_the_form():
    r, model, _ = await run(["Which days can you come in?", call("list_facts", facts=FACTS),
                             call("ask_user", questions=[{"fact": 3, "text": "Which days can you come in?"}])], c=ctx())
    assert model.seen[1][-1].content == email_agent.NUDGE_ASK
    assert r == {"kind": "questions", "questions": [{"text": "Which days can you come in?", "choices": []}], "notes": []}


async def test_the_run_ends_after_max_turns_ai_turns_not_graph_steps():
    """60 graph steps allowed only 8 AI turns (about 7 steps each); now the AI turns are counted."""
    script = [call("find_source", quote="stuck at the Lyon office")] * (email_agent.MAX_TURNS + 5)
    r, model, _ = await run(script)
    assert len(model.seen) == email_agent.MAX_TURNS
    assert r == {"kind": "answer", "text": email_agent.NOTE_UNFINISHED}


# --- the user's own sentences in the draft box (review finding 5, 17 Dec 2026) ---

TYPED_DRAFT = Draft(to="", subject="Monday", body=BODY + "\nI moved to Lyon in May.")


async def test_a_sentence_the_user_typed_in_the_draft_is_the_users_words_and_the_ais_is_not():
    c = ctx(just_write=True, draft=TYPED_DRAFT, ai_draft=BODY)
    r, model, _ = await run([call("find_source", quote="I moved to Lyon in May"),
                             call("find_source", quote="so I can't make our Monday 3pm meeting"),
                             call("submit_email", body=TYPED_DRAFT.body),
                             call("back_sentences", items=GOOD + [{"n": 5, "quotes": ["I moved to Lyon in May"]}])], c=c)
    found = tool_results(model)
    assert found[0] == "found in the user's words" and found[1] == "not found"
    assert r["kind"] == "email" and "I moved to Lyon in May." in r["email"]["body"]       # kept, not removed


async def test_the_paid_prompt_lists_the_typed_sentences_and_only_those():
    from server.prompts import build_messages
    c = ctx(draft=TYPED_DRAFT, ai_draft=BODY)
    system = build_messages(c, "email")[0]["content"]
    assert "<typed_by_user>\nThe user typed these sentences of the draft themselves:\nI moved to Lyon in May.\n</typed_by_user>" in system
    assert "the sentences the user typed in the draft" in system
    assert "<typed_by_user>\n" not in build_messages(ctx(draft=TYPED_DRAFT, ai_draft=TYPED_DRAFT.body), "email")[0]["content"]
    assert "<typed_by_user>\n" not in build_messages(c.model_copy(update={"paid": False}), "email")[0]["content"]


def test_the_ai_draft_comes_from_the_panel_as_aiDraft():
    from server.models import Context
    c = Context.model_validate({"settings": {}, "page": {"title": "t", "url": "u", "text": "", "emails": []},
                                "aiDraft": "AI text"})
    assert c.ai_draft == "AI text" and make_ctx().ai_draft is None

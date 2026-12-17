"""Paid mode: the email agent (8 Dec 2026). One model writes the email and proves every sentence with tools; code
and a judge (proof_judge.py, a different model) check the proof.

Why an agent: a test of 99 requests (6 Dec 2026, prereg4, judged by Claude Haiku) found 0.49 made-up details per
email with an agent that proves its sentences, against 1.07 with the chain it replaces (a fact plan, the writer, then
a claim check), p < 0.001, and it was faster (median 24 s against 33 s). Its 9 runs without an email replied in plain
text: they answered a question, or asked for missing facts. Asking is now the ask_user tool, and the panel shows the
questions as a form (Hasib, 8 Dec 2026).

The tools (the model writes the request; code runs it):
  find_source(quote)       are these words in the user's words, on the page, or nowhere?
  list_facts(facts)        only when asking is allowed (prompts.can_ask), and then required before writing or asking:
                           the facts the email's text needs, each with a quote or an empty quote (missing). Code
                           checks the quotes. Step 1 (8 Dec 2026) showed GLM asking for facts it had or did not need
                           (the To address, the course of an essay); Hasib: look first, then ask only what is missing.
  ask_user(questions)      only when asking is allowed: each question names a missing fact by its number, and code
                           drops the others. The judge (proof_judge.needed) then drops the questions the email can
                           do without. If none is left, the agent is told to write instead; otherwise it
                           stops, and the panel shows the questions as a form.
  submit_email(to, body)   the Email model checks them; code numbers the sentences and shows them.
                           An empty To, when asking is allowed, is checked once: an address in the user's words or
                           on the page goes back to the agent; with none anywhere, code asks the user for it, if
                           the question judge finds the email needs one.
  back_sentences(items)    for every sentence: quotes from the user's words or the page, or no_proof.
    Code checks that every sentence has an item, that every quote is found (claims.found_in), and that every number
    of a sentence is in a source. The judge then rules on the sentences code passed: one without quotes that needs
    proof fails, and so does one that says more than its quotes. The judge runs when code found nothing, or when this
    try is the last one; so a try that code already fails costs no judge call. Failures go back to the agent; after
    MAX_TRIES failed tries code removes the failing sentences, and the user is told.
The subject is not the agent's: once the body is final, subject.write_subject writes it from the body (17 Dec 2026).
"""
import json
import logging

import openai
from langchain.agents import create_agent
from langchain.agents.middleware import ToolCallLimitMiddleware, after_model, before_model
from langchain_core.messages import HumanMessage
from langchain_core.tools import tool
from langgraph.errors import GraphRecursionError
from pydantic import BaseModel, ConfigDict, Field, field_validator

from .. import llm
from ..email_parse import emails_in
from ..paid import WRITER_THINKING, writer_settings
from ..prompts import MAX_QUESTIONS, build_messages, can_ask
from . import proof_judge
from .subject import write_subject
from .claims import found_in, numbers, page_text, remove_sentence, split_sentences, too_short, user_text

log = logging.getLogger("research")

MAX_TRIES = 2            # failed proofs before code removes the failing sentences
# Each tool call counts as a step; the limits stop a loop (the agent test used the same ones).
# ask_user 2: a call refused before list_facts must not use up the asking; the first questions sent end the run
# submit_email 4: one may be refused for an empty To (once), and the other three are the tries
LIMITS = {"submit_email": 4, "back_sentences": 3, "find_source": 12, "list_facts": 2, "ask_user": 2}
# The run is limited by AI turns, counted in stop_when_done. LangGraph's recursion_limit counts the graph's internal
# steps (about 7 per turn: the model, the tools, one per check), so the old limit of 60 allowed only 8 turns, and the
# runs that needed 8 failed (2 of 52 in step 1, 9-10 Dec 2026). The longest finished run took 7 turns.
MAX_TURNS = 14
MAX_STEPS = 200          # a safety net only

DRAFT_ASK = ("Write the email now. Use the web page, my saved info, and everything in this chat, including anything "
             "I said about its purpose, length or style.")

SHORT = "too short: copy at least 3 words, with the words around it"
ASK_TO = "What email address should this email go to?"
NOTE_NOT_ASKED = "Not asked, because the email can do without it: "
NUDGE = "Reply with a tool: write the email with submit_email."
NUDGE_ASK = ("Reply with a tool: ask the user with ask_user (after list_facts), or write the email with submit_email. "
             "A question in plain text reaches the user without the form.")

NOTE_REMOVED ="Removed what its source does not support: "
NOTE_UNJUDGED = "The second check of the email could not run this time: check the email before you send it."
NOTE_UNFINISHED = "I could not finish the email this time. Please try again."


class Fact(BaseModel):
    fact: str = Field(description="a fact the email's text needs, in a few words")
    quote: str = Field(default="", description="the exact words, at least 3, copied from the user's words or the "
                                               "web page that give this fact; empty when it is in neither")


class Email(BaseModel):
    """What submit_email takes. A broken rule goes back to the agent as an error, and it tries again. A missing To
    was an error too (GLM, step 1, 8 Dec 2026), but an email can be written without it: the user types it in."""
    model_config = ConfigDict(str_strip_whitespace=True)
    to: str = Field(default="", description="the recipient's address, from the web page or the user's words; "
                                            "empty only if it is in neither")
    body: str = Field(min_length=1)

    @field_validator("to")
    @classmethod
    def one_address(cls, to):
        # only the form: whether the address is on the page or in the chat is checked later (email_parse.checked_draft)
        name, at, domain = to.partition("@")
        if to and not (name and at and "." in domain.strip(".") and "@" not in domain and " " not in to):
            raise ValueError("give one email address, such as name@example.com, or leave it empty")
        return to


class Question(BaseModel):
    fact: int = Field(description="the number, from list_facts, of the missing fact this question asks for")
    text: str = Field(description="one short question")
    choices: list[str] = Field(default_factory=list,
                               description="the likely answers when there are only a few, otherwise none")


class Backing(BaseModel):
    n: int = Field(description="the sentence number")
    no_proof: bool = Field(default=False, description="true when the sentence tells the reader nothing that is true "
                                                      "or false about the user or the situation, and commits the "
                                                      "user to nothing")
    quotes: list[str] = Field(default_factory=list, description="the exact words, at least 3 each, copied from the "
                                                                "user's words or the web page, that say what the "
                                                                "sentence says")


def _text(message) -> str:
    c = getattr(message, "content", "")
    if isinstance(c, list):
        c = " ".join(p.get("text", "") if isinstance(p, dict) else str(p) for p in c)
    return (c or "").strip()


async def run_agent(ctx, guide=None, natural=None, draft_button=False, model=None, judge=None, need=None,
                    subject=None) -> dict:
    """One run of the agent. Returns one of:
      {"kind": "email", "email": {"to", "subject", "body", "rest"}, "notes": [what the user is told]}
      {"kind": "questions", "questions": [{"text", "choices"}]}
      {"kind": "answer", "text": the agent's reply in plain text}
    model, judge (the proof), need (the questions) and subject (the subject writer) can be replaced in tests."""
    words, page = user_text(ctx), page_text(ctx)
    known = numbers(words + "\n" + page)
    judge = judge or proof_judge.judge
    need = need or (lambda texts: proof_judge.needed(ctx, texts))
    subject = subject or (lambda body: write_subject(ctx, body))
    asking = can_ask(ctx)
    st = {"draft": None, "sentences": [], "final": None, "failed": 0, "questions": None, "notes": [],
          "missing": None, "listed": 0, "to_checked": False,
          "turns": 0, "nudged": False}
    # missing: the numbers of the facts list_facts found nowhere (None: not called yet). A second call adds to the
    # first and its numbers go on from there (listed), so questions about the first list stay valid.

    def where(quote):
        return "user" if found_in(quote, words) else "page" if found_in(quote, page) else None

    def short(quote):
        return too_short(quote, words) or too_short(quote, page)

    @tool
    def find_source(quote: str) -> str:
        """Whether these words (at least 3) are in the user's words, on the web page, or nowhere."""
        w = where(quote)
        if w is None and short(quote):
            return SHORT
        return {"user": "found in the user's words", "page": "found on the web page", None: "not found"}[w]

    @tool
    def list_facts(facts: list[Fact]) -> str:
        """Before writing: the facts the email's text needs, each with the words that give it, or an empty quote."""
        lines, missing, unfound = [], set(st["missing"] or ()), False
        for i, f in enumerate(facts, st["listed"] + 1):
            q = f.quote.strip()
            w = where(q) if q else None
            if not q:
                missing.add(i)
                lines.append(f"{i}. {f.fact}: missing")
            elif w:
                lines.append(f"{i}. {f.fact}: found in " + ("the user's words" if w == "user" else "the web page"))
            else:
                unfound = True
                lines.append(f"{i}. {f.fact}: the quote " + ("is " + SHORT if short(q) else "was not found"))
        st["missing"], st["listed"] = missing, st["listed"] + len(facts)
        then = ("\nFor a quote that was not found or is too short, copy the exact words (at least 3) and call "
                "list_facts again, or leave its quote empty if the fact is not there." if unfound else "")
        return "\n".join(lines) + then

    @tool
    async def ask_user(questions: list[Question]) -> str:
        """Ask the user, before writing, for missing facts the email cannot do without. The user answers in a form."""
        if st["missing"] is None:
            return "Call list_facts first."
        kept = [q for q in questions if q.text.strip() and q.fact in st["missing"]][:MAX_QUESTIONS]
        if not kept:
            return ("No question was sent: each question must ask for a missing fact from list_facts, by its "
                    "number. Write the email now with submit_email, and leave out what is missing.")
        keep, why = await need([q.text for q in kept])
        dropped = [q.text for i, q in enumerate(kept, 1) if i not in keep]
        if dropped:      # the user sees what was not asked, and can still give it
            st["notes"].append(NOTE_NOT_ASKED + " / ".join(
                f'"{q.text}"' + (f" ({why[i]})" if why.get(i) else "") for i, q in enumerate(kept, 1) if i not in keep))
        kept = [q for i, q in enumerate(kept, 1) if i in keep]
        if not kept:
            return ("No question was sent: the email can do its job without these answers. Write the email now with "
                    "submit_email, and leave out what is missing.")
        st["questions"] = kept
        return "The questions were sent to the user" + (
            " (not these, which the email does not need: " + " / ".join(dropped) + ")" if dropped else "") + \
            ". Reply with DONE."

    @tool(args_schema=Email)
    async def submit_email(body: str, to: str = "") -> str:
        """Submit the email. Code numbers its sentences; then call back_sentences."""
        if st["questions"]:
            return "The questions were sent to the user. Reply with DONE."
        if asking and st["missing"] is None:
            return "Call list_facts first."
        if st["final"]:
            return "The email is already final. Reply with DONE."
        if not to and asking and not st["to_checked"]:
            # GLM left To empty and never asked, though no address was anywhere (step 1, 9 Dec 2026). Code can see
            # whether an address exists, so code checks, once; Hasib: look first, ask only if it is not found.
            st["to_checked"] = True
            found = list(dict.fromkeys(emails_in(words) + list(ctx.page.emails) + emails_in(page)))
            if found:
                # n3 (10 Dec 2026): "give the recipient's address" made GLM put the backup person of an
                # out-of-office reply in To; the address must belong to the person the email is sent to
                return ("The To is empty. These addresses were found in the user's words or on the page: " +
                        ", ".join(found[:5]) + ". Use one as to only if it belongs to the person this email is sent "
                        "to; otherwise call submit_email again with an empty to.")
            # no address anywhere: told to ask, GLM wrote with an empty To anyway (10 Dec 2026), so code asks
            # itself, if the question judge finds the email needs one (an out-of-office reply does not), and only
            # before any questions for this email: a question the user skipped is not asked again
            if ctx.ask_rounds == 0 and 1 in (await need([ASK_TO]))[0]:
                st["questions"] = [Question(fact=0, text=ASK_TO)]
                return "No address was found, so code asked the user for it. Reply with DONE."
        st["draft"] = {"to": to, "subject": "", "body": body, "rest": ""}     # Email stripped them; subject: at the end
        st["sentences"] = split_sentences(body)
        numbered = "\n".join(f"{i}. {s}" for i, s in enumerate(st["sentences"], 1))
        return "The sentences:\n" + numbered + "\nNow call back_sentences with one item for every number."

    @tool
    async def back_sentences(items: list[Backing]) -> str:
        """Back every numbered sentence of the submitted email: no_proof, or quotes."""
        if not st["draft"]:
            return "Submit the email first with submit_email."
        if st["final"]:
            return "The email is already final. Reply with DONE."
        sents = st["sentences"]
        given = {}
        for b in items:
            if 1 <= b.n <= len(sents):
                given.setdefault(b.n, b)
        proofs = {i: [(q.strip(), where(q)) for q in b.quotes if q.strip()] for i, b in given.items()}
        bad = {}
        for i, s in enumerate(sents, 1):
            b = given.get(i)
            if b is None:
                bad[i] = "no item was given for it"
            elif numbers(s) - known:
                bad[i] = "it has a number that is not in the user's words or the page"
            elif any(w is None for _, w in proofs[i]):
                bad[i] = ("a quote is " + SHORT if any(w is None and short(q) for q, w in proofs[i])
                          else "its quotes were not found in the user's words or the page")
            elif not proofs[i] and not b.no_proof:
                bad[i] = "it has neither quotes nor no_proof"
        last = st["failed"] + 1 >= MAX_TRIES
        if not bad or last:
            rulings = await judge(ctx, sents, proofs)
            if rulings is None:
                st["notes"].append(NOTE_UNJUDGED)
            else:
                for i, r in rulings.items():
                    if i in bad:
                        continue
                    if not proofs.get(i) and r.needs_proof:
                        bad[i] = "it tells the reader something, or commits the user to something, and has no quotes"
                    elif proofs.get(i) and r.says_more:
                        bad[i] = "it says more than its quotes" + (": " + r.why.strip() if r.why.strip() else "")
        if not bad:
            st["final"] = st["draft"]
            return "Accepted. The email is final. Reply with DONE."
        st["failed"] += 1
        if st["failed"] >= MAX_TRIES:
            body = st["draft"]["body"]
            for i in sorted(bad):
                out = remove_sentence(body, sents[i - 1])      # the sentence was split from this body
                body = body if out is None else out
            st["final"] = {**st["draft"], "body": body}
            st["notes"].append(NOTE_REMOVED + " / ".join('"' + sents[i - 1] + '"' for i in sorted(bad)))
            return "Code removed the failing sentences. The email is final. Reply with DONE."
        return ("Problems:\n" + "\n".join(f"- sentence {i}: {why}" for i, why in sorted(bad.items())) +
                "\nChange or remove these sentences, then call submit_email again.")

    tools = [find_source, submit_email, back_sentences] + ([list_facts, ask_user] if asking else [])
    messages = build_messages(ctx, "email", guide, natural)
    if draft_button:
        messages.append({"role": "user", "content": DRAFT_ASK})
    @before_model(can_jump_to=["end"])
    def stop_when_done(state, runtime):
        """Once the email or the questions are final, code ends the run: no model call just to reply DONE. It also
        counts the AI turns and ends the run after MAX_TURNS."""
        if st["final"] or st["questions"]:
            return {"jump_to": "end"}
        st["turns"] += 1
        return {"jump_to": "end"} if st["turns"] > MAX_TURNS else None

    @after_model(can_jump_to=["model"])
    def use_a_tool(state, runtime):
        """A plain-text reply before the email or the questions are final goes back once: a3 (10 Dec 2026) asked
        its questions as chat text, and the user got no form."""
        last = state["messages"][-1]
        if getattr(last, "tool_calls", None) or st["final"] or st["questions"] or st["nudged"]:
            return None
        st["nudged"] = True
        return {"messages": [HumanMessage(NUDGE_ASK if asking else NUDGE)], "jump_to": "model"}

    agent = create_agent(model or llm.chat_model(writer_settings(ctx), extra_body=WRITER_THINKING), tools=tools,
                         system_prompt=messages[0]["content"],
                         middleware=[stop_when_done, use_a_tool] +
                         [ToolCallLimitMiddleware(tool_name=t.name, run_limit=LIMITS[t.name]) for t in tools])
    reply = ""
    try:
        out = await agent.ainvoke({"messages": messages[1:]}, config={"recursion_limit": MAX_STEPS})
        last = out["messages"][-1]
        reply = _text(last) if getattr(last, "type", "") == "ai" else ""      # not a tool's result
    except GraphRecursionError:
        log.warning("email agent: step limit reached")
    except (openai.OpenAIError, json.JSONDecodeError) as e:
        if st["final"] is None and not st["questions"]:
            raise (llm.service_error(e) or llm.LlmError("empty")) from e
        log.warning("email agent: the model failed after the email was final: %s", type(e).__name__)
    if st["turns"] > MAX_TURNS:
        log.warning("email agent: turn limit reached")
    if st["questions"]:
        return {"kind": "questions", "questions": [q.model_dump(include={"text", "choices"}) for q in st["questions"]],
                "notes": st["notes"]}
    if st["final"]:
        # the subject is written from the final body only (Hasib, 17 Dec 2026), so it rests on checked facts
        text, notes = await subject(st["final"]["body"])
        return {"kind": "email", "email": {**st["final"], "subject": text}, "notes": st["notes"] + notes}
    if reply and reply.upper().rstrip(".") != "DONE":
        return {"kind": "answer", "text": reply}
    return {"kind": "answer", "text": NOTE_UNFINISHED}

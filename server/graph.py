"""The three flows as LangGraph graphs: a chat message, the Draft email button, and Humanize (free mode only).

Each step (node) reads the flow's state and returns the parts it changes; the edges say which step comes next.
A conditional edge picks the next step from the state, e.g. "answer" or "write email" after the router.

Free mode (the model in the user's Settings), as before the web research:
    chat:      route -> answer
                    \\-> write email -> read email -> check recipient
    draft:     write email -> read email -> check recipient
    humanize:  rewrite -> safe fixes -> fix sentences -> plain swaps -> report   (word lists)

Paid mode (the app's own models, server/paid.py: DeepSeek for the router, answers and web advice; GLM flash for
the email agent; Haiku for the judge of its proof; gpt-oss-safeguard for the guard):
    chat:      guard -> refuse   (a harmful request)
                    \\-> route -> answer
                              \\-> find advice -> email agent -> check recipient   (an email)
                                                             \\-> the questions, or a plain answer, go to the chat
               a message that answers the questions goes from guard straight to find advice
    draft:     guard -> find advice -> email agent -> check recipient   (or the questions)
    humanize:  none; find advice also gets the web advice on natural writing, and the agent uses it
Facts about the user come only from the user (chat, saved info, files); the page and the web advice are context.
The email agent (research/email_agent.py) asks for missing facts, or writes the email and proves every sentence;
code and the judge check the proof. Each step's time is printed in the server log.
"""
import asyncio
import time
from typing import Optional, TypedDict

from langgraph.graph import END, START, StateGraph

from . import guard, llm
from .email_parse import checked_draft, draft_note, extract_email, plain_email, saved_text
from .factcheck import fact_report, fact_sources
from .humanize import (fix_sentences, humanize_messages, keep_frame, lang_of, phrase_count, plain_swaps,
                       safe_fixes)
from .jscompat import js_re, js_trim
from .models import Context
from .paid import writer_settings
from .prompts import DRAFT_INSTRUCTION, build_messages
from .research.advice import email_advice, natural_advice
from .research.email_agent import run_agent
from .routing import route_or_answer


# ---------- chat: answer or email ----------
class ChatState(TypedDict, total=False):
    ctx: Context
    text: str               # the user's new message
    route: str              # how the router was asked: "tool" or "marker"
    wants_email: bool       # the router's decision
    reply: str              # the model's reply
    advice: dict            # paid mode: web advice for this kind of email: {"guide", "researched", "note"}
    natural: dict           # paid mode: web advice on natural writing, the same shape
    refused: bool           # paid mode: the guard found a harmful request
    notes: list             # paid mode: what the guard and the email agent tell the user
    usage: Optional[dict]
    result: dict            # what goes back to the panel


def _timed(name, step):
    """The step, with its time printed in the server log (to see where the seconds go)."""
    async def run(state):
        start = time.perf_counter()
        try:
            return await step(state)
        finally:
            print(f"[Page and Mail Assistant] step {name}: {time.perf_counter() - start:.1f} s")
    return run


def guide_of(state):
    return (state.get("advice") or {}).get("guide")


async def route(state: ChatState):
    r = await route_or_answer(state["ctx"])
    return {"route": r["via"], "wants_email": r["write_email"], "reply": r["content"], "usage": r["usage"]}


async def guard_inputs(state):
    """Paid mode: the security check (guard.py), shared by chat and draft. A harmful request is refused; hidden
    instructions to the AI are cut out of the page, the CV and the cover letters before any other step reads them."""
    g = await guard.check(state["ctx"])
    if g["refused"]:
        return {"refused": True}
    return {"ctx": g["ctx"], "notes": g["notes"]}


async def refuse(state: ChatState):
    return {"result": {"kind": "answer", "text": guard.REFUSAL, "offer_draft": False}}


def natural_of(state):
    return (state.get("natural") or {}).get("guide")


async def find_advice(state):
    """Both kinds of web advice (research/advice.py), looked up at the same time because neither needs the other: how
    this kind of email is written (saved, or researched now) and how writing sounds human (researched once, then
    saved). Shared by chat and draft."""
    email, natural = await asyncio.gather(email_advice(state["ctx"]), natural_advice(state["ctx"]))
    return {"advice": email, "natural": natural}


async def agent_email(state: ChatState):
    """Paid mode: the email agent asks, or writes and proves the email, or answers in plain text."""
    r = await run_agent(state["ctx"], guide_of(state), natural_of(state))
    if r["kind"] == "email":
        return {"result": {"kind": "email", "email": r["email"]}, "notes": (state.get("notes") or []) + r["notes"]}
    if r["kind"] == "questions":
        return {"result": {"kind": "questions", "questions": r["questions"]},
                "notes": (state.get("notes") or []) + r["notes"]}
    return {"result": _answer(r["text"])}


async def write_email(state: ChatState):
    """Free mode: the model in the user's Settings writes the email."""
    r = await llm.call_llm(writer_settings(state["ctx"]), build_messages(state["ctx"], "email"))
    print("[Page and Mail Assistant] email step, sent by:", state.get("route", "answering"))
    return {"reply": r["content"], "usage": r["usage"]}


_SHOWN_TAGS = js_re(r"<\/?email>|<\s*write_email\s*\/?>", "gi")


def _answer(reply):
    # An email the model wrote here instead of asking for the email step stays in the chat; the user decides
    # whether it goes to the draft box or is discarded.
    shown = js_trim(_SHOWN_TAGS.sub("", reply))
    return {"kind": "answer", "text": shown, "offer_draft": bool(extract_email(shown) or plain_email(shown))}


async def answer(state: ChatState):
    return {"result": _answer(state["reply"])}


async def read_email(state: ChatState):
    email = extract_email(state["reply"])
    # the email step may still answer in plain text when the message did not ask for an email
    return {"result": {"kind": "email", "email": email}} if email else {"result": _answer(state["reply"])}


async def check_recipient(state: ChatState):
    ctx = state["ctx"]
    email = state["result"]["email"]
    draft = checked_draft(email, ctx.page, ctx.messages, ctx.draft, saved_text(ctx))
    # the email goes to the draft box; the chat keeps only a short note (the draft is sent as context anyway)
    note = draft_note(draft["to"], ctx.page) + ("\n\n" + email["rest"] if email["rest"] else "")
    return {"result": {"kind": "email", "draft": draft, "note": note}}


def _after_guard(state):
    if state.get("refused"):
        return "refuse"
    # a message that answers the questions is part of the email request, so the router is skipped
    return "find_advice" if state["ctx"].answering else "route"


def _after_read(state):
    return "check_recipient" if state["result"]["kind"] == "email" else END


def _after_route(state):
    if not state["wants_email"]:
        return "answer"
    return "find_advice" if state["ctx"].paid else "write_email"


def _chat_graph():
    g = StateGraph(ChatState)
    for name, step in [("guard", guard_inputs), ("refuse", refuse), ("route", route), ("find_advice", find_advice),
                       ("email_agent", agent_email), ("write_email", write_email), ("answer", answer),
                       ("read_email", read_email), ("check_recipient", check_recipient)]:
        g.add_node(name, _timed(name, step))
    g.add_conditional_edges(START, lambda s: "guard" if s["ctx"].paid else "route", ["guard", "route"])
    g.add_conditional_edges("guard", _after_guard, ["refuse", "route", "find_advice"])
    g.add_edge("refuse", END)
    g.add_conditional_edges("route", _after_route, ["answer", "find_advice", "write_email"])
    g.add_edge("answer", END)
    g.add_edge("find_advice", "email_agent")
    g.add_conditional_edges("email_agent", _after_read, ["check_recipient", END])
    g.add_edge("write_email", "read_email")
    g.add_conditional_edges("read_email", _after_read, ["check_recipient", END])
    g.add_edge("check_recipient", END)
    return g.compile()


chat_flow = _chat_graph()


# ---------- the Draft email button ----------
class DraftState(TypedDict, total=False):
    ctx: Context
    advice: dict
    natural: dict
    questions: list         # paid mode: the agent's questions; no draft yet
    failed: str             # paid mode: the agent wrote no email; the user's draft stays as it was
    refused: bool
    notes: list
    reply: str
    usage: Optional[dict]
    email: Optional[dict]
    layout: str
    draft: dict


_DRAFT_ASK = [{"role": "user", "content": DRAFT_INSTRUCTION}]


async def draft_agent(state: DraftState):
    """Paid mode: the email agent, told to write now. If it writes no email (it failed, or it replied in plain
    text), the user's draft stays as it was and the user gets the agent's text as a notice. Free mode's
    "unexpected layout" (the whole reply in the body) is for a model that ignored the email format, which the
    agent cannot do: it hands in the email through a tool."""
    r = await run_agent(state["ctx"], guide_of(state), natural_of(state), draft_button=True)
    if r["kind"] == "email":
        return {"email": r["email"], "layout": "email", "notes": (state.get("notes") or []) + r["notes"]}
    if r["kind"] == "questions":
        return {"questions": r["questions"], "notes": (state.get("notes") or []) + r["notes"]}
    return {"failed": r["text"]}


async def draft_write(state: DraftState):
    """Free mode: the model in the user's Settings writes the email."""
    r = await llm.call_llm(writer_settings(state["ctx"]), build_messages(state["ctx"], "email") + _DRAFT_ASK)
    return {"reply": r["content"], "usage": r["usage"]}


async def draft_read(state: DraftState):
    email = extract_email(state["reply"])
    if email:
        return {"email": email, "layout": "email"}
    # an unexpected layout: the whole reply (or the email found in it as plain text) goes into the body
    loose = plain_email(state["reply"])
    return {"email": {"to": "", "subject": "", "body": loose["body"] if loose else js_trim(state["reply"])}, "layout": "unexpected"}


async def draft_check(state: DraftState):
    ctx = state["ctx"]
    return {"draft": checked_draft(state["email"], ctx.page, ctx.messages, ctx.draft, saved_text(ctx))}


def _draft_graph():
    g = StateGraph(DraftState)
    g.add_node("guard", _timed("guard", guard_inputs))
    g.add_node("find_advice", _timed("find_advice", find_advice))
    g.add_node("email_agent", _timed("email_agent", draft_agent))
    g.add_node("write_email", _timed("write_email", draft_write))
    g.add_node("read_email", _timed("read_email", draft_read))
    g.add_node("check_recipient", _timed("check_recipient", draft_check))
    g.add_conditional_edges(START, lambda s: "guard" if s["ctx"].paid else "write_email", ["guard", "write_email"])
    g.add_conditional_edges("guard", lambda s: END if s.get("refused") else "find_advice", ["find_advice", END])
    g.add_edge("find_advice", "email_agent")
    g.add_conditional_edges("email_agent", lambda s: END if s.get("questions") or s.get("failed") else "check_recipient",
                            ["check_recipient", END])
    g.add_edge("write_email", "read_email")
    g.add_edge("read_email", "check_recipient")
    g.add_edge("check_recipient", END)
    return g.compile()


draft_flow = _draft_graph()


# ---------- Humanize, free mode only: the Humanize from before the web research, with word lists ----------
# Paid mode has no Humanize since 6 Dec 2026: the writer uses the web advice on natural writing in the first draft.
# Pressed again and again, a plain full rewrite brought phrases back (phi3: 8 times in 9 presses), so every step
# is only kept when it leaves fewer machine-sounding phrases and the same facts.
class OldHumanizeState(TypedDict, total=False):
    ctx: Context
    before: dict            # the draft as it was: to, subject, body
    lang: str
    sources: str
    subject: str
    body: str
    result: dict


async def rewrite(state: OldHumanizeState):
    """1. a full rewrite, for the flow of the whole email"""
    ctx, before, lang = state["ctx"], state["before"], state["lang"]
    r = await llm.call_llm(ctx.settings, humanize_messages(ctx, before))
    email = extract_email(r["content"]) or plain_email(r["content"])
    out = {"subject": before["subject"], "body": before["body"]}
    if email and not (lang and lang_of(email["body"]) and lang_of(email["body"]) != lang):
        cand = {"subject": email["subject"] or before["subject"], "body": keep_frame(before["body"], email["body"])}
        rep = fact_report(before, cand, state["sources"])
        if phrase_count(cand["body"]) <= phrase_count(before["body"]) and not rep["dropped"] and not rep["added"]:
            out = cand
    return out


async def safe_fix_step(state: OldHumanizeState):
    """2. what the code can fix by itself: filler sentences and punctuation"""
    return {"body": safe_fixes(state["body"])}


async def fix_sentence_step(state: OldHumanizeState):
    """3. the sentences that still sound machine-written, sent back one by one and checked one by one"""
    return {"body": await fix_sentences(state["ctx"].settings, state["body"], state["lang"])}


async def plain_swap_step(state: OldHumanizeState):
    """4. plain words for whatever is left"""
    return {"body": plain_swaps(state["body"])}


async def report(state: OldHumanizeState):
    before = state["before"]
    # the recipient is never the model's to change
    after = {"to": before["to"], "subject": state["subject"], "body": state["body"]}
    if after["subject"] == before["subject"] and after["body"] == before["body"]:
        return {"result": {"changed": False}}
    rep = fact_report(before, after, state["sources"])
    rep["phrases"] = [phrase_count(before["body"]), phrase_count(after["body"])]
    return {"result": {"changed": True, "draft": after, "report": rep}}


def _old_humanize_graph():
    g = StateGraph(OldHumanizeState)
    steps = [("rewrite", rewrite), ("safe_fixes", safe_fix_step), ("fix_sentences", fix_sentence_step),
             ("plain_swaps", plain_swap_step), ("report", report)]
    for name, step in steps:
        g.add_node(name, step)
    g.add_edge(START, "rewrite")
    for (a, _), (b, _) in zip(steps, steps[1:]):
        g.add_edge(a, b)
    g.add_edge("report", END)
    return g.compile()


humanize_old_flow = _old_humanize_graph()


def humanize_start(ctx):
    """The first state of the Humanize flow: the draft from the text boxes, its language, and the fact sources."""
    before = {"to": ctx.draft.to, "subject": ctx.draft.subject, "body": ctx.draft.body}
    return {"ctx": ctx, "before": before, "lang": lang_of(before["body"]), "sources": fact_sources(ctx)}

"""The three flows as LangGraph graphs: a chat message, the Draft email button, and Humanize.

Each step (node) reads the flow's state and returns the parts it changes; the edges say which step comes next.
A conditional edge picks the next step from the state, e.g. "answer" or "write email" after the router.

    chat:      word check -> route -> answer
                         \\-> write email -> read email -> check recipient
    draft:     write email -> read email -> check recipient
    humanize:  rewrite -> safe fixes -> fix sentences -> plain swaps -> report
"""
from typing import Optional, TypedDict

from langgraph.graph import END, START, StateGraph

from . import llm
from .email_parse import checked_draft, draft_note, extract_email, plain_email
from .factcheck import fact_report, fact_sources
from .humanize import (fix_sentences, humanize_messages, keep_frame, lang_of, phrase_count, plain_swaps,
                       safe_fixes)
from .jscompat import js_re, js_trim
from .models import Context
from .prompts import DRAFT_INSTRUCTION, build_messages
from .routing import route_or_answer, wants_draft


# ---------- chat: answer or email ----------
class ChatState(TypedDict, total=False):
    ctx: Context
    text: str               # the user's new message
    route: str              # what sent it to the email step: "words", "tool" or "marker"
    wants_email: bool       # the router's decision
    reply: str              # the model's reply
    usage: Optional[dict]
    result: dict            # what goes back to the panel


async def word_check(state: ChatState):
    # usual email words ("write", "draft", "make it shorter") skip the router's extra request
    return {"route": "words"} if wants_draft(state["text"], bool(js_trim(state["ctx"].draft.body))) else {}


async def route(state: ChatState):
    r = await route_or_answer(state["ctx"])
    return {"route": r["via"], "wants_email": r["write_email"], "reply": r["content"], "usage": r["usage"]}


async def write_email(state: ChatState):
    r = await llm.call_llm(state["ctx"].settings, build_messages(state["ctx"], "email"))
    print("[Page and Mail Assistant] email step, sent by:", state["route"])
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
    draft = checked_draft(email, ctx.page, ctx.messages, ctx.draft)
    # the email goes to the draft box; the chat keeps only a short note (the draft is sent as context anyway)
    note = draft_note(draft["to"], ctx.page) + ("\n\n" + email["rest"] if email["rest"] else "")
    return {"result": {"kind": "email", "draft": draft, "note": note}}


def _chat_graph():
    g = StateGraph(ChatState)
    for name, step in [("word_check", word_check), ("route", route), ("write_email", write_email),
                       ("answer", answer), ("read_email", read_email), ("check_recipient", check_recipient)]:
        g.add_node(name, step)
    g.add_edge(START, "word_check")
    g.add_conditional_edges("word_check", lambda s: "write_email" if s.get("route") == "words" else "route", ["write_email", "route"])
    g.add_conditional_edges("route", lambda s: "write_email" if s["wants_email"] else "answer", ["write_email", "answer"])
    g.add_edge("answer", END)
    g.add_edge("write_email", "read_email")
    g.add_conditional_edges("read_email", lambda s: "check_recipient" if s["result"]["kind"] == "email" else END, ["check_recipient", END])
    g.add_edge("check_recipient", END)
    return g.compile()


chat_flow = _chat_graph()


# ---------- the Draft email button ----------
class DraftState(TypedDict, total=False):
    ctx: Context
    reply: str
    usage: Optional[dict]
    email: Optional[dict]
    layout: str
    draft: dict


async def draft_write(state: DraftState):
    msgs = build_messages(state["ctx"]) + [{"role": "user", "content": DRAFT_INSTRUCTION}]
    r = await llm.call_llm(state["ctx"].settings, msgs)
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
    return {"draft": checked_draft(state["email"], ctx.page, ctx.messages, ctx.draft)}


def _draft_graph():
    g = StateGraph(DraftState)
    g.add_node("write_email", draft_write)
    g.add_node("read_email", draft_read)
    g.add_node("check_recipient", draft_check)
    g.add_edge(START, "write_email")
    g.add_edge("write_email", "read_email")
    g.add_edge("read_email", "check_recipient")
    g.add_edge("check_recipient", END)
    return g.compile()


draft_flow = _draft_graph()


# ---------- Humanize ----------
# Pressed again and again, a plain full rewrite brought phrases back (phi3: 8 times in 9 presses), so every step
# is only kept when it leaves fewer machine-sounding phrases and the same facts.
class HumanizeState(TypedDict, total=False):
    ctx: Context
    before: dict            # the draft as it was: to, subject, body
    lang: str
    sources: str
    subject: str
    body: str
    result: dict


async def rewrite(state: HumanizeState):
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


async def safe_fix_step(state: HumanizeState):
    """2. what the code can fix by itself: filler sentences and punctuation"""
    return {"body": safe_fixes(state["body"])}


async def fix_sentence_step(state: HumanizeState):
    """3. the sentences that still sound machine-written, sent back one by one and checked one by one"""
    return {"body": await fix_sentences(state["ctx"].settings, state["body"], state["lang"])}


async def plain_swap_step(state: HumanizeState):
    """4. plain words for whatever is left"""
    return {"body": plain_swaps(state["body"])}


async def report(state: HumanizeState):
    before = state["before"]
    # the recipient is never the model's to change
    after = {"to": before["to"], "subject": state["subject"], "body": state["body"]}
    if after["subject"] == before["subject"] and after["body"] == before["body"]:
        return {"result": {"changed": False}}
    rep = fact_report(before, after, state["sources"])
    rep["phrases"] = [phrase_count(before["body"]), phrase_count(after["body"])]
    return {"result": {"changed": True, "draft": after, "report": rep}}


def _humanize_graph():
    g = StateGraph(HumanizeState)
    steps = [("rewrite", rewrite), ("safe_fixes", safe_fix_step), ("fix_sentences", fix_sentence_step),
             ("plain_swaps", plain_swap_step), ("report", report)]
    for name, step in steps:
        g.add_node(name, step)
    g.add_edge(START, "rewrite")
    for (a, _), (b, _) in zip(steps, steps[1:]):
        g.add_edge(a, b)
    g.add_edge("report", END)
    return g.compile()


humanize_flow = _humanize_graph()


def humanize_start(ctx):
    """The first state of the Humanize flow: the draft from the text boxes, its language, and the fact sources."""
    before = {"to": ctx.draft.to, "subject": ctx.draft.subject, "body": ctx.draft.body}
    return {"ctx": ctx, "before": before, "lang": lang_of(before["body"]), "sources": fact_sources(ctx)}

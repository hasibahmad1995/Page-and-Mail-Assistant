"""Paid mode: before the email is written, the AI lists what this email needs, and asks for what is missing.

Facts about the user come only from the user: their chat messages, saved info and files. The web page and the web
advice are context and guidance, never facts about the user (Hasib, 3 Dec 2026).

The needs of an email depend on how this kind of email is written (the web advice), what the user asked, and the
context (the web page, which may be anything or empty). Hasib's idea (4 Dec 2026): find the gaps from these, and ask
the user only for those. The AI reads exactly what the writer will read, plus one instruction: list the needs of
this email, each with the words that create it (its source) and the words that fill it. The AI decides from
meaning, so it works for any kind of email and any page, with no word lists. Code then checks the words:
- a need whose source words are not in the web advice, the user's words or the page is dropped;
- a need about the user is filled only by the user's own words (claims.found_in); a need about the other side or
  the topic may also be filled by the page;
- a question exists only for a required need that is not filled, at most MAX_QUESTIONS.
The filled needs about the user become the writer's fact list, with the user's own words.

Before this (3 Dec), one open-ended call listed facts and invented questions; the same request got 0 to 3
questions from run to run. If this call fails, there is no plan (None) and no questions: the email is still
written, with the general fact rules as before.
"""
import logging
from typing import Literal, Optional

from pydantic import BaseModel, Field

from .. import llm
from ..paid import writer_settings
from ..prompts import build_messages
from .advice import MAX_TOKENS
from .claims import all_found, found_in, user_text

log = logging.getLogger("research")

MAX_QUESTIONS = 3
MAX_ROUNDS = 2          # after 2 rounds of questions the email is written, so asking can never loop

NEEDS_INSTRUCTION = """Do not write the email yet. First list what this email needs, and what fills each need.

From the web advice (how this kind of email is written), the user's request, and the web page if it is relevant
to the request, list the things this email needs to do its job. For each need give:
- need: what the email needs, in one short line.
- about: "user" when only the user can know it: what they did, have, know, want, or said, including what they
  said about a talk or meeting. "other" when it is about the recipient, the other side or the topic.
- source: the exact words, copied from the web advice, the user's words or the web page, that make the email
  need it.
- fill: the exact words that fill the need, each copied word for word from one place, one quote per part. For a
  need about the user only the user's words count: this chat, the saved info and the files (CV, cover letters,
  instruction files). The web page and the web advice are never facts about the user: a duty, skill or topic on
  the web page is not something the user did, has or said. For a need about the other side, the web page or the
  user's words count. If nothing fills it, give no quotes. A fact the user gave in any form fills the need, even
  if it is not exact.
- required: true only when the email cannot do its job without it; false when it can leave it out.
- question: one short question to the user that would fill it, in the language the user writes in.

Do not list contact details: the email is sent from the user's own account. Do not list a need that was already
asked about in this chat and that the user did not answer: they chose to leave it out."""


class Need(BaseModel):
    need: str = Field(description="what the email needs, in one short line")
    about: Literal["user", "other"] = Field(description='"user": only the user can know it; "other": the other side or the topic')
    source: str = Field(description="the exact words from the web advice, the user's words or the web page that create this need")
    fill: list[str] = Field(default_factory=list, description="the exact words that fill it, one quote per part, or none")
    required: bool = Field(description="the email cannot do its job without it")
    question: str = Field(default="", description="one short question to the user that would fill it")


class Needs(BaseModel):
    needs: list[Need] = Field(default_factory=list)


class Fact(BaseModel):
    fact: str           # the need and the user's own words that fill it, for the writer
    quote: str          # the user's words


class FactPlan(BaseModel):
    facts: list[Fact] = Field(default_factory=list)
    questions: list[str] = Field(default_factory=list)


def should_ask(ctx) -> bool:
    return not ctx.just_write and ctx.ask_rounds < MAX_ROUNDS


def advice_text(guide) -> str:
    return "\n".join(a["text"] for a in guide["advice"]) if guide and guide["advice"] else ""


def plan_from_needs(ctx, guide, needs) -> FactPlan:
    """Code's part: which needs are real, which are filled, and what to ask."""
    words = user_text(ctx)
    sources = "\n\n".join([words, ctx.page.title, ctx.page.text, advice_text(guide)])
    facts, questions = [], []
    for n in needs:
        if not n.need.strip() or not found_in(n.source, sources):
            log.info("need dropped, its source words are not in the advice, the user's words or the page")
            continue
        fills = [q.strip() for q in n.fill if q.strip()]
        if all_found(fills, words if n.about == "user" else words + "\n\n" + ctx.page.text):
            if n.about == "user":
                facts.append(Fact(fact=n.need.strip() + ": " + " ... ".join('"' + q + '"' for q in fills),
                                  quote=" ... ".join(fills)))
        elif n.required and n.question.strip() and n.question.strip() not in questions:
            questions.append(n.question.strip())
    return FactPlan(facts=facts, questions=questions[:MAX_QUESTIONS])


async def plan_facts(ctx, guide=None, extra=None) -> Optional[FactPlan]:
    """The checked plan (the writer's facts and the questions), or None when the call failed.
    extra: messages after the context (the Draft button's instruction), so the plan sees what the writer sees."""
    messages = build_messages(ctx, "email", guide) + list(extra or [])
    messages.append({"role": "user", "content": NEEDS_INSTRUCTION})
    try:
        # the writer model plans (it is the one that has to write with these facts). Thinking is left on: the
        # writer model (GLM flash) refuses requests that turn it off ("Reasoning is mandatory", tested 3 Dec).
        model = llm.chat_model(writer_settings(ctx), max_tokens=MAX_TOKENS)
        out = await model.with_structured_output(Needs).ainvoke(messages)
    except Exception as e:                                           # noqa: BLE001  the email is still written
        log.warning("needs plan failed: %s", type(e).__name__)
        return None
    return plan_from_needs(ctx, guide, out.needs)

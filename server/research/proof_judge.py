"""Paid mode: the judge of the email agent's proof and questions (research/email_agent.py), a different model from
the writer (paid.PAID_JUDGE_MODEL), so it never judges its own writing. needed() (below) decides which of the agent's
questions the email cannot do without.

Code checks that a quote exists in the user's words or on the page, not what the quote means. Two gaps are left,
and the judge closes them in one call per try, for the whole email (Hasib, 8 Dec 2026):
  1. needs_proof: the agent marks some sentences "no proof needed" itself. Does the sentence tell the reader
     something true or false about the user or the situation, or commit the user to something? Then it needs proof.
     The rule is a principle, not a list of sentence types: a list ("greetings, thanks, politeness") let a made-up
     offer through as "polite".
  2. says_more: does a sentence with proof say more than its proof? ("I have had a high fever all week" with the
     proof "got sick monday".) A fact about the user is proven only by the user's own words, never by the page.

says_more was too strict at first: it failed true sentences for wording ("no hot water since then" against the
proof "no hot water since"), and code then removed them (8 Dec 2026, 3 of 4 emails). It now counts only a fact or a
promise the proof does not give. It still failed a plain request ("Could you please arrange for someone to fix it
as soon as possible?" with the proof "ask him to fix it", step 1, 9 Dec 2026), and code removed the email's main
request; so a request now says more only for a specific detail, the same line as in needs_proof.

Test (8 Dec 2026, 11 agent emails, 73 sentences labelled by hand, 3 runs per model, rule 1 only): Haiku found 27-28
of the 29 sentences with facts and flagged none of the 35 harmless ones. All models missed facts inside a question
("Could we move it to Thursday at 10am?"). Saying "a question or a request can contain such facts too" caught it,
but also flagged 8-9 generic requests ("Please let me know if you need anything else"), which the agent would then
have to delete. So the rule now says a question or request needs proof only when it carries a specific detail.
"""
import logging

from pydantic import BaseModel, Field

from ..paid import judge_settings
from .advice import research_model

log = logging.getLogger("research")

JUDGE_INSTRUCTION = """An email the user will send, split into numbered sentences. Under some sentences is its proof:
words copied from the user's own words (user) or from the web page the user has open (page).

{sentences}

For every numbered sentence, decide:
- needs_proof: true if the sentence tells the reader something that is true or false about this user or this
  situation, or commits the user to something. A question or a request needs proof only when it carries a specific
  detail, such as a date, a time, an amount or an item. False if the sentence would fit any email of this kind
  without changing a word.
- says_more: only for a sentence with proof. True only if a reader learns a fact from the sentence, or a promise
  by the user, that its proof does not give. The same fact in other words, polite wording, or what the proof plainly
  means is not more. A question or a request says more only when it asks for a specific detail, such as a date, a
  time, an amount or an item, that its proof does not give. A fact about the user
  (what they did, have, know, offer, promise or plan) is proven only by proof from the user's words, never by the
  web page.
- why: when says_more is true, the part that is not proven, in a few words.
Give one item for every number."""


class Ruling(BaseModel):
    n: int = Field(description="the sentence number")
    needs_proof: bool
    says_more: bool = False
    why: str = ""


class Rulings(BaseModel):
    items: list[Ruling] = Field(default_factory=list)


def listing(sentences, proofs) -> str:
    """The numbered sentences, each with its proof: proofs = {n: [(quote, "user" or "page")]}."""
    lines = []
    for i, s in enumerate(sentences, 1):
        lines.append(f"{i}. {s}")
        lines += [f'   proof ({where}): "{q}"' for q, where in proofs.get(i, [])]
    return "\n".join(lines)


NEED_INSTRUCTION = """The user asked an assistant for an email. The user's messages:

{asked}

Before writing, the assistant looked in the user's messages, saved info and files and on the web page they have
open. The answers to these questions are in none of them, and the assistant wants to ask the user:

{questions}

For every numbered question, decide needed: true if the email cannot be written or sent, or cannot do its job,
without the answer (an email cannot be sent without the recipient's address), or if the answer is the main thing the
email asks for or tells. False if the email can do its job without it, and the answer would only add detail or make
the email better.
why: when needed is false, why the email can do without the answer, in a few words.
Give one item for every number."""


class Need(BaseModel):
    n: int = Field(description="the question number")
    needed: bool
    why: str = ""


class Needs(BaseModel):
    items: list[Need] = Field(default_factory=list)


async def needed(ctx, questions):
    """(keep, why): the numbers (from 1) of the questions the email cannot do without, and for each dropped number
    the judge's reason, which the user is shown (Hasib, 10 Dec 2026: a dropped question must not be invisible).
    When the call fails, all of them are kept: asking one question too many costs the user less than an email with a
    gap.
    Step 1 (8 Dec 2026): even after looking first, GLM asked for details the email did not need (the flat's address
    in a letter to the landlord, how urgent a repair is). Whether a fact is needed is now a second model's call.
    Step 1 v5 (10 Dec 2026): it dropped the days of a leave request, the main fact of that email, and kept "why" over
    "which charge" in a card dispute; the main-thing rule was added."""
    asked = "\n\n".join(m.content for m in ctx.messages if m.role == "user")
    prompt = NEED_INSTRUCTION.format(asked=asked, questions="\n".join(f"{i}. {q}" for i, q in enumerate(questions, 1)))
    try:
        out = await research_model(judge_settings(ctx)).with_structured_output(Needs).ainvoke(
            [{"role": "user", "content": prompt}])
    except Exception as e:                                           # noqa: BLE001
        log.warning("question judge failed: %s", type(e).__name__)
        return set(range(1, len(questions) + 1)), {}
    ruled = {}
    for r in out.items:
        ruled.setdefault(r.n, r)
    keep = {i for i in range(1, len(questions) + 1) if i not in ruled or ruled[i].needed}
    return keep, {i: ruled[i].why.strip() for i in ruled if i not in keep and 1 <= i <= len(questions)}


async def judge(ctx, sentences, proofs):
    """{n: Ruling} for the numbered sentences (the first ruling for a number counts), or None when the call failed."""
    prompt = JUDGE_INSTRUCTION.format(sentences=listing(sentences, proofs))
    try:
        out = await research_model(judge_settings(ctx)).with_structured_output(Rulings).ainvoke(
            [{"role": "user", "content": prompt}])
    except Exception as e:                                           # noqa: BLE001  the email is kept, with a note
        log.warning("proof judge failed: %s", type(e).__name__)
        return None
    rulings = {}
    for r in out.items:
        if 1 <= r.n <= len(sentences):
            rulings.setdefault(r.n, r)
    return rulings

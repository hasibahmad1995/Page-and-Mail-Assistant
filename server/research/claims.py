"""Paid mode: the claim check after writing (3 Dec 2026; stricter since 6 Dec 2026). Everything an email tells the
reader, offers or asks needs a source; only polite lines are free.

The user's own words are their chat messages, their saved info and their files (CV, cover letters, instruction
files): the only source of facts about the user and of what the user offers, plans or asks. The web page is a
source only for facts about the job, the company, the recipient or the topic. The web advice is never a source.

1. Code splits the email into numbered sentences. An AI (the app's main model, not the writer) gives a verdict for
   every sentence: polite (adds nothing), supported (with the exact words from a source that say it), or
   unsupported, and whether it is about the user. Code checks that every sentence got one, so the AI can't skip a
   sentence without it showing (before 4 Dec it listed only the sentences it chose, and missed the subtle ones).
2. Code checks each quote (a claim may have several): is it really in the user's words, or, for a fact not about the
   user, on the page? This step is plain text search, so the AI can't talk its way past it. Code also finds any
   number that no source has in digits, even in a sentence called polite. Each claim that fails gets a second,
   focused look (one AI call per claim, at the same time): is it only polite, or which exact words say it? Code
   checks those words again. A claim is unsupported only when both looks fail.
3. Unsupported claims: the writer gets one try to rewrite the email without them; the new email is checked again;
   any sentence still unsupported is removed by code. The user is told what was removed, and which sentences the
   check skipped.

Limits: the AI may judge a sentence wrongly (a sentence called polite is checked only for numbers), and code checks
that a quote exists, not that it really says the same as the sentence (a changed number can pass the second look if
the AI quotes the right place with the old number). If the check fails, the email is kept and the user is told.
"""
import asyncio
import logging
import re
from typing import Literal

from pydantic import BaseModel, Field

from .. import llm
from ..email_parse import extract_email
from ..jscompat import js_trim
from ..paid import writer_settings
from ..prompts import build_messages, fit_page, page_plan
from .advice import research_model
from .safety import FENCE_RULE, fence

log = logging.getLogger("research")

# Since 6 Dec 2026 every sentence that tells the reader something, offers, promises, plans or asks needs a source;
# only polite lines are free. Before, offers, requests, feelings and facts about the job or recipient were skipped,
# and a live check found the writer adding offers ("happy to send any materials") and changing a request ("bring a
# dish" became "totally optional"). Hasib: facts must not be made up or changed; feelings are fine to some extent.
_POLITE = ("a greeting, a sign-off, thanks, courtesy, or a short polite feeling or hope about this contact (\"I "
           "enjoyed our talk\", \"I hope to hear from you\", \"No worries if not\"). It adds no fact, offer, promise, "
           "plan, request, detail or condition")
_WHOSE = ("Facts about the user, and what the user offers, promises, plans or asks: quotes only from <user_words>. "
          "Facts about the job, the company, the recipient or the topic: quotes from <user_words> or the web page.")

CHECK_INSTRUCTION = """Check an email the user will send: everything it tells the reader, offers or asks must come
from a source.

The user's own words, the only source of facts about the user:
<user_words>
{user}
</user_words>

The web page the user has open, a source only for facts about the job, the company, the recipient or the topic.
{fence_rule}
{page}

The email, one numbered sentence per line:
<email>
{sentences}
</email>

Give a verdict for every numbered sentence, in order, none skipped:
- "polite": """ + _POLITE + """.
- "supported": the sentence tells the reader something as true (about the user, a talk or meeting, the job, the
  company, the recipient, a date or an amount), or offers, promises, plans or asks for something, and the sources
  say all of it. Copy the exact words that say it: one quote per part, each copied word for word from one place.
  """ + _WHOSE + """
- "unsupported": the same kind of sentence, but the sources do not say it, say less than the sentence does, or say
  something different (for example the user asks for something and the sentence makes it optional).
For "supported" and "unsupported", also say whether the sentence is about the user (what the user did, has, knows,
feels, offers, promises, plans or asks), and its claim in a few words."""

FIX_INSTRUCTION = """These sentences in the email say things I never said or asked for:
{sentences}
Rewrite the email without those claims: remove them, or keep only the part I did say. Add nothing new: no new
detail, offer, plan, condition or number. Change nothing else. Reply with only the <email> block."""


class Claim(BaseModel):
    sentence: str
    claim: str
    quotes: list[str] = Field(default_factory=list)
    about_user: bool = True
    numbers: list[int] = Field(default_factory=list)    # numbers code found in no source


class Verdict(BaseModel):
    n: int = Field(description="the sentence's number")
    verdict: Literal["supported", "unsupported", "polite"]
    about_user: bool = Field(default=True, description="for a supported or unsupported sentence: is it about the user")
    claim: str = Field(default="", description="for a supported or unsupported sentence: its claim in a few words")
    quotes: list[str] = Field(default_factory=list,
                              description="for a supported sentence: the exact words from the sources, one per part")


class Verdicts(BaseModel):
    sentences: list[Verdict] = Field(default_factory=list)


# A sentence ends at a line break, or at . ! ? before a capital letter or a digit, except after a short capitalised
# word such as "Dr." (so "Dear Dr. Ortiz," stays whole) and after a word with a dot inside, such as "e.g.". Joining
# two sentences by mistake only makes the unit bigger.
_SENTENCE_END = re.compile(r"(?<![A-Z][a-z]\.)(?<![A-Z][a-z][a-z]\.)(?<!\.[A-Za-z]\.)(?<=[.!?])[ \t]+(?=[A-Z0-9\"'(])|\n+")


def split_sentences(body):
    return [p.strip() for p in _SENTENCE_END.split(body) if p.strip()]


# A second, focused look at each claim the first pass could not support: the first pass sometimes leaves the quote
# empty for a claim the user did make (1 of 3 runs in a live test, 3 Dec 2026), which would remove a true sentence.
SUPPORT_INSTRUCTION = """The user's own words:
<user_words>
{user}
</user_words>
{page}
A sentence from an email the user will send:
"{sentence}"
It was read as this claim: "{claim}"{numbers}

If the sentence is only """ + _POLITE + """, set polite to true.
Otherwise, copy the exact words that say the same thing, in any wording: one quote per part, each copied word for
word from one place. {whose} If the sources do not say it, give no quotes."""

_WHOSE_USER = "Quotes only from <user_words>."


class Support(BaseModel):
    polite: bool = Field(description="the sentence is only polite and adds no fact, offer, promise, plan, request, "
                                     "detail or condition")
    quotes: list[str] = Field(default_factory=list,
                              description="the exact words from the sources that say the same, one per part, or none")


def user_text(ctx) -> str:
    """The user's own words: their chat messages, saved info and files."""
    parts = [m.content for m in ctx.messages if m.role == "user"]
    parts += [ctx.settings.profile] + [f.text for f in ctx.files]
    return "\n\n".join(p for p in parts if p and p.strip())


def _words(t):
    return " ".join(re.findall(r"[^\W_]+", t.lower()))


def all_found(quotes, text) -> bool:
    """True when there is at least one quote and code finds every one of them in the text."""
    return bool(quotes) and all(found_in(q, text) for q in quotes)


def found_in(quote, text) -> bool:
    """True when the quote's words appear, in order, in the text (case, punctuation and spacing ignored)."""
    q = _words(quote)
    return len(q) >= 3 and (" " + q + " ") in (" " + _words(text) + " ")


_THOUSANDS = re.compile(r"(?<=\d)[,.](?=\d{3}\b)")


def numbers(text) -> set[int]:
    """The numbers written with digits in a text: "2,300" counts as 2300; 0 is left out."""
    return {int(n) for n in re.findall(r"\d+", _THOUSANDS.sub("", text)) if int(n) != 0}


def page_text(ctx) -> str:
    """The page as the writer saw it: cut to the same size."""
    return fit_page(ctx.page.text, page_plan(ctx, "email")["limit"]) if js_trim(ctx.page.text) else ""


def sourced(quotes, about_user, words, page) -> bool:
    """At least one quote, and code finds every one in the user's words, or, for a fact not about the user, on the
    page."""
    return bool(quotes) and all(found_in(q, words) or (not about_user and found_in(q, page)) for q in quotes)


async def unsupported_claims(ctx, body):
    """{"bad": the claims code could not find in a source, "skipped": sentences that got no verdict},
    or None when the check failed."""
    sentences = split_sentences(body)
    numbered = "\n".join(f"{i}. {t}" for i, t in enumerate(sentences, 1))
    words, page = user_text(ctx), page_text(ctx)
    prompt = CHECK_INSTRUCTION.format(user=words or "(nothing)", fence_rule=FENCE_RULE,
                                      page=fence(page or "(no page)"), sentences=numbered)
    try:
        out = await research_model(ctx.settings).with_structured_output(Verdicts).ainvoke(
            [{"role": "user", "content": prompt}])
    except Exception as e:                                           # noqa: BLE001  the email is kept
        log.warning("claim check failed: %s", type(e).__name__)
        return None
    verdicts = {}
    for v in out.sentences:
        if 1 <= v.n <= len(sentences):
            verdicts.setdefault(v.n, v)                              # the first verdict for a number counts
    known = numbers(words + "\n" + page)
    claims = []
    for n, v in sorted(verdicts.items()):
        s = sentences[n - 1]
        new = sorted(numbers(s) - known)              # code's own check: a number no source has gets a second look
        if v.verdict == "polite" and not new:
            continue
        claims.append(Claim(sentence=s, claim=v.claim.strip() or s, quotes=v.quotes if v.verdict == "supported" else [],
                            about_user=v.about_user and v.verdict != "polite", numbers=new))
    bad = [c for c in claims if c.numbers or not sourced(c.quotes, c.about_user, words, page)]
    second = await asyncio.gather(*(_support(ctx, words, page, c) for c in bad))
    skipped = [t for i, t in enumerate(sentences, 1) if i not in verdicts]
    return {"bad": [c for c, s in zip(bad, second) if not _passes(s, c, words, page)], "skipped": skipped}


def _passes(s, c, words, page) -> bool:
    """The second look keeps a claim when it is only polite (and has no number from nowhere), or code finds its
    quotes in a source."""
    if s is None:
        return False
    return (s.polite and not c.numbers) or sourced(s.quotes, c.about_user, words, page)


async def _support(ctx, words, page, c):
    """The second look at one claim, or None when it failed (the claim then stays unsupported). The page goes with a
    claim that is not about the user only: a fact about the user can't come from it, and the prompt stays small."""
    with_page = bool(page) and not c.about_user
    page_part = ("\nThe web page, a source only for facts about the job, the company, the recipient or the topic. " +
                 FENCE_RULE + "\n" + fence(page) + "\n") if with_page else ""
    nums = ("\nIt has numbers that no source has in digits: " + ", ".join(map(str, c.numbers)) +
            ". Quote the words that give each of them, or give no quotes.") if c.numbers else ""
    prompt = SUPPORT_INSTRUCTION.format(user=words or "(nothing)", page=page_part, sentence=c.sentence, claim=c.claim,
                                        numbers=nums, whose=_WHOSE if with_page else _WHOSE_USER)
    try:
        return await research_model(ctx.settings).with_structured_output(Support).ainvoke(
            [{"role": "user", "content": prompt}])
    except Exception as e:                                           # noqa: BLE001
        log.warning("claim support check failed: %s", type(e).__name__)
        return None


def remove_sentence(body, sentence):
    """The body without the sentence (matched across any spacing), or None when it is not in the body."""
    parts = sentence.split()
    if not parts:
        return None
    m = re.search(r"\s+".join(re.escape(p) for p in parts), body)
    if not m:
        return None
    out = body[:m.start()] + body[m.end():]
    out = re.sub(r"[ \t]{2,}", " ", out)
    out = re.sub(r"[ \t]+([.,;:!?])", r"\1", out)
    out = re.sub(r"[ \t]+\n", "\n", out)
    return re.sub(r"\n{3,}", "\n\n", out).strip()


def _block(email):
    return "<email>\nTo: " + email["to"] + "\nSubject: " + email["subject"] + "\n\n" + email["body"] + "\n</email>"


def _skipped_note(skipped):
    return ["The fact check skipped these sentences, check them: " + " / ".join(skipped)] if skipped else []


async def check_claims(ctx, email, guide=None, facts=None, extra=None, natural=None):
    """{"email": the checked email, "notes": [what the user is told]}. email: {"to", "subject", "body", "rest"}.
    The rewrite gets the same prompt as the writer (natural: the advice on natural writing), so it keeps the tone."""
    r = await unsupported_claims(ctx, email["body"])
    if r is None:
        return {"email": email, "notes": ["The fact check could not run this time: check the email before you send it."]}
    bad = r["bad"]
    if not bad:
        return {"email": email, "notes": _skipped_note(r["skipped"])}
    log.info("claim check: %d unsupported, the writer rewrites once", len(bad))
    msgs = build_messages(ctx, "email", guide, facts, natural) + list(extra or []) + [
        {"role": "assistant", "content": _block(email)},
        {"role": "user", "content": FIX_INSTRUCTION.format(sentences="\n".join("- " + c.sentence for c in bad))}]
    try:
        fixed = extract_email((await llm.call_llm(writer_settings(ctx), msgs))["content"])
    except llm.LlmError as e:
        log.warning("claim fix failed: %s", e.code or e.status)
        fixed = None
    first = [c.claim for c in bad]
    if fixed:
        email = {**email, "subject": fixed["subject"] or email["subject"], "body": fixed["body"]}
        r = await unsupported_claims(ctx, email["body"])
        if r is None:
            return {"email": email, "notes": ["The fact check could not finish: check the email before you send it."]}
        bad = r["bad"]
        if not bad:
            return {"email": email, "notes": ["Rewrote what you never said: " + "; ".join(first) + "."] +
                    _skipped_note(r["skipped"])}
    body = email["body"]
    for c in bad:
        out = remove_sentence(body, c.sentence)     # the sentence was split from this body, so it is found
        body = body if out is None else out
    notes = ["Removed what you never said: " + "; ".join(c.claim for c in bad) + "."]
    return {"email": {**email, "body": body}, "notes": notes + _skipped_note(r["skipped"])}

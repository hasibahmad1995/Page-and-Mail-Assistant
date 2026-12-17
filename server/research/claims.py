"""Paid mode: the plain-code checks behind the email agent's proof (research/email_agent.py).

The user's own words are their chat messages, their saved info, their files (CV, cover letters, instruction
files) and the sentences they typed in the draft box themselves (typed_by_user). Code splits the email into sentences, finds quotes in a text (words in order, case, punctuation and spacing
ignored), finds the numbers written in digits, and removes a sentence from the body. These checks are plain text
search, so the AI can't talk its way past them; what a sentence means is judged by research/proof_judge.py.

From 3 to 7 Dec 2026 this file held the claim check that ran after the writer (an AI gave every sentence a verdict,
code checked its quotes, the writer rewrote once). A test of 99 requests (6 Dec 2026, prereg5) found no fewer
made-up details with it (1.06 per email before and after), and the agent that proves its own sentences replaced it.
"""
import re

from ..jscompat import js_trim
from ..prompts import fit_page, page_plan


# A sentence ends at a line break, or at . ! ? before a capital letter or a digit, except after a short capitalised
# word such as "Dr." (so "Dear Dr. Ortiz," stays whole) and after a word with a dot inside, such as "e.g.". Joining
# two sentences by mistake only makes the unit bigger.
_SENTENCE_END = re.compile(r"(?<![A-Z][a-z]\.)(?<![A-Z][a-z][a-z]\.)(?<!\.[A-Za-z]\.)(?<=[.!?])[ \t]+(?=[A-Z0-9\"'(])|\n+")


def split_sentences(body):
    return [p.strip() for p in _SENTENCE_END.split(body) if p.strip()]


def typed_by_user(ctx) -> list[str]:
    """The sentences of the draft box that the AI did not write: the user typed them, or changed an AI sentence.
    Before (review finding 5, 15 Dec 2026) the draft box was not the user's words at all, so when the user asked
    for a change, the proof could remove the sentences they had typed themselves. The whole box does not count:
    a draft the AI wrote without proof (free mode) would then prove itself. Spacing is ignored."""
    if ctx.ai_draft is None:
        return []
    ai = {" ".join(s.split()) for s in split_sentences(ctx.ai_draft)}
    return [s for s in split_sentences(ctx.draft.body) if " ".join(s.split()) not in ai]


def user_text(ctx) -> str:
    """The user's own words: their chat messages, saved info, files, and what they typed in the draft box."""
    parts = [m.content for m in ctx.messages if m.role == "user"]
    parts += [ctx.settings.profile] + [f.text for f in ctx.files] + ["\n".join(typed_by_user(ctx))]
    return "\n\n".join(p for p in parts if p and p.strip())


def _words(t):
    return " ".join(re.findall(r"[^\W_]+", t.lower()))


def found_in(quote, text) -> bool:
    """True when the quote's words appear, in order, in the text (case, punctuation and spacing ignored).
    The quote must be at least 3 words (or the whole text, when the text is shorter): "the" proves nothing."""
    q, t = _words(quote), _words(text)
    return bool(q) and len(q.split()) >= min(3, len(t.split())) and (" " + q + " ") in (" " + t + " ")


def too_short(quote, text) -> bool:
    """True when the quote's words are in the text but are too few for found_in. The agent is told so, because
    "not found" made it copy the same words again ("ref 55019", step 1, 9 Dec 2026)."""
    q, t = _words(quote), _words(text)
    return bool(q) and not found_in(quote, text) and (" " + q + " ") in (" " + t + " ")


_THOUSANDS = re.compile(r"(?<=\d)[,.](?=\d{3}\b)")


def numbers(text) -> set[int]:
    """The numbers written with digits in a text: "2,300" counts as 2300; 0 is left out."""
    return {int(n) for n in re.findall(r"\d+", _THOUSANDS.sub("", text)) if int(n) != 0}


def page_text(ctx) -> str:
    """The page as the writer saw it: cut to the same size."""
    return fit_page(ctx.page.text, page_plan(ctx, "email")["limit"]) if js_trim(ctx.page.text) else ""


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

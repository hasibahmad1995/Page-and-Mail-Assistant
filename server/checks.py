"""Checks shown under the draft while the user types: machine-sounding phrases and words from old cover letters."""
import regex

from .email_parse import GREETING_RE
from .factcheck import hard_facts
from .humanize import lang_of
from .jscompat import js_re, js_trim, u16len
from .prompts import files_of

# Names and codes found only in the old cover letters: in a new email they were most likely copied by mistake
# ("a Kafka pipeline at Siemens Energy" turned up in a phi3 draft for another company).
NOT_NAMES = set("mr mrs ms dr prof professor herr frau dear hello hi sehr liebe lieber hallo team hiring".split(" "))
_CODE_LIKE = js_re(r"[a-z@/-]")
_GREETING_NAME = js_re(r"\p{Lu}[\p{L}'-]+", "gu")
_NAME_IN_SENTENCE = js_re(r"(?<=[a-z0-9,;)]\s+)\p{Lu}[\p{L}-]{2,}", "gu")


def letter_leaks(body, ctx):
    letters = files_of(ctx, "letter")
    if not letters or not js_trim(body):
        return []
    others = "\n".join([ctx.page.text, ctx.settings.profile,
                        *(f.text for f in files_of(ctx, "cv")), *(f.text for f in files_of(ctx, "instructions")),
                        *(m.content for m in ctx.messages if m.role == "user")]).lower()
    body_facts = set(hard_facts(body))
    found = []

    def add(x):
        if x not in found:
            found.append(x)

    for f in letters:
        # codes, addresses and links (plain numbers like 2023 are too common to mean anything)
        for t in hard_facts(f.text):
            if _CODE_LIKE.search(t) and u16len(t) >= 4 and t in body_facts and t not in others:
                add(t)
        names = []
        g = GREETING_RE.search(f.text)
        if g:
            names += [m.group(0) for m in _GREETING_NAME.finditer(g.group(0))]
        # capitalised words inside a sentence; in German every noun is capitalised, so only the greeting counts there
        if lang_of(f.text) != "de":
            names += [m.group(0) for m in _NAME_IN_SENTENCE.finditer(f.text)]
        for w in dict.fromkeys(names):
            if u16len(w) < 3 or w.lower() in NOT_NAMES or w.lower() in others:
                continue
            if regex.search(r"(?:^|[^\p{L}])" + regex.escape(w) + r"(?![\p{L}])", body, regex.IGNORECASE):
                add(w)
    return found

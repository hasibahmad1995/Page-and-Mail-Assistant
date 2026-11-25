"""Fact check: numbers, codes, addresses and links must survive a rewrite."""
from .email_parse import EMAIL_RE, emails_in
from .jscompat import js_re, u16len

URL_RE = js_re(r"\b(?:https?:\/\/|www\.)[^\s<>\"'()[\]]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,6}\/[^\s<>\"'()[\]]*", "gi")
_SCHEME = js_re(r"^https?:\/\/")
_WWW = js_re(r"^www\.")
_URL_END = js_re(r"[/.,;:!?]+$")
_WITH_DIGIT = js_re(r"\S*\d\S*", "g")
_WRAPPING = js_re(r"^[(\"'[]+|[)\"'\].,;:!?]+$", "g")


def hard_facts(text):
    out = []   # a list used as an ordered set: the order is the one JavaScript's Set kept
    seen = set()

    def add(x):
        if x not in seen:
            seen.add(x)
            out.append(x)

    t = str(text)
    for e in emails_in(t):
        add(e.lower())
    t = EMAIL_RE.sub(" ", t)
    for m in URL_RE.finditer(t):
        add(_URL_END.sub("", _WWW.sub("", _SCHEME.sub("", m.group(0).lower()))))
    t = URL_RE.sub(" ", t)
    # any word with a digit in it: years, reference codes, phone parts, grades, durations
    for m in _WITH_DIGIT.finditer(t):
        k = _WRAPPING.sub("", m.group(0)).lower()
        if k:
            add(k)
    return out


def fact_report(before, after, sources):
    """dropped: in the old draft but not the new one; added: in the new draft but nowhere the model could have taken it from."""
    old_text = before["subject"] + "\n" + before["body"]
    new_text = after["subject"] + "\n" + after["body"]
    old_facts = hard_facts(old_text)
    new_facts = hard_facts(new_text)
    new_set = set(new_facts)
    known = set(hard_facts(old_text + "\n" + sources))

    # long items also count when they are glued to other text ("Ref.DA-2026-14")
    def inside(f, text):
        return u16len(f) >= 5 and f in text.lower()

    return {
        "dropped": [f for f in old_facts if f not in new_set and not inside(f, new_text)],
        "added": [f for f in new_facts if f not in known and not inside(f, old_text + "\n" + sources)],
    }


def fact_sources(ctx):
    """Everything the model may legitimately take a number or link from."""
    return "\n".join([ctx.page.text, ctx.settings.profile, *(f.text for f in ctx.files),
                      *(m.content for m in ctx.messages if m.role == "user")])

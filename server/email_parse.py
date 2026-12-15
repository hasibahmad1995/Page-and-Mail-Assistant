"""Emails in model replies: taking an email out of a reply, and the recipient check."""
from .jscompat import js_re, js_trim, u16len

EMAIL_RE = js_re(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}", "g")
BAD_TLD = js_re(r"\.(png|jpe?g|gif|svg|webp|css|js)$", "i")


def emails_in(s):
    return [m.group(0) for m in EMAIL_RE.finditer(str(s)) if not BAD_TLD.search(m.group(0))]


# Finds an <email> block (or, if the model skipped the tags, a "Subject:" header) and splits it up.
_BLOCK = js_re(r"<email>\s*([\s\S]*?)\s*<\/email>", "i")
_HAS_SUBJECT = js_re(r"^[ \t]*subject[ \t]*:", "im")
_HEADER_START = js_re(r"^[ \t]*(to|subject)[ \t]*:", "im")
_TAGS = js_re(r"<\/?email>", "gi")
_HEADER = js_re(r"^\s*(to|subject)\s*:\s*(.*)$", "i")
_ECHOED = js_re(r"<([\w_]+)>[\s\S]*?(<\/\1>|$)", "g")
_ANY_TAG = js_re(r"<\/?[\w_]+>", "g")
_LEAD_IN = js_re(r":\s*$")


def extract_email(reply):
    m = _BLOCK.search(reply)
    if m:
        inner = m.group(1)
        rest = reply[:m.start()] + reply[m.end():]
    else:
        clean = reply.replace("**", "")
        if not _HAS_SUBJECT.search(clean):
            return None
        start = _HEADER_START.search(clean).start()
        inner = _TAGS.sub("", clean[start:])
        rest = _TAGS.sub("", clean[:start])
    lines = inner.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    to = ""
    subject = ""
    i = 0
    while i < len(lines):
        h = _HEADER.search(lines[i].replace("**", ""))
        if not h:
            break
        if h.group(1).lower() == "to":
            to = js_trim(h.group(2))
        else:
            subject = js_trim(h.group(2))
        i += 1
    body = js_trim("\n".join(lines[i:]))
    if not body:
        return None
    # drop lead-in lines like "Here is your email:", and prompt parts a small model echoed back (seen with phi3)
    rest = _ANY_TAG.sub("", _ECHOED.sub("", rest))
    rest = js_trim("\n".join(line for line in rest.split("\n") if not _LEAD_IN.search(line)))
    if u16len(rest) > 300:   # the format allows one short sentence; anything longer is noise
        rest = ""
    return {"to": to, "subject": subject, "body": body, "rest": rest}


# An email the model wrote as plain chat text: from a greeting line ("Dear Ms Keller,") to the end.
GREETING_RE = js_re(r"^[ \t]*(dear|hello|hi|hey|greetings|good (?:morning|afternoon|evening)|sehr geehrte\w*|liebe\w*|hallo|guten tag)\b[^\n]{0,60}$", "im")


def plain_email(reply):
    m = GREETING_RE.search(reply)
    if not m:
        return None
    body = js_trim(reply[m.start():])
    if len([line for line in body.split("\n") if js_trim(line)]) < 3:
        return None
    return {"to": "", "subject": "", "body": body, "rest": ""}


def saved_text(ctx):
    """The user's saved info and files: their addresses count as the user's own, like the ones typed in the chat."""
    return "\n".join([ctx.settings.profile or ""] + [f.text for f in ctx.files])


def checked_draft(email, page, messages, draft, saved=""):
    """The recipient may only be a real address found on the page, or one the user typed in the chat or keeps in
    the saved info or files (saved, added 10 Dec 2026: an address there was wiped); an address the model decoded from
    a disguise or made up is not one of them.
    When the model's choice isn't one of those, guess only if there is a single candidate; otherwise leave To
    empty and let the user pick (guessing the first address once sent an application to a privacy@ address)."""
    allowed = {x.lower() for x in page.emails}
    typed = "\n".join(m.content for m in messages if m.role == "user")
    allowed.update(x.lower() for x in emails_in(typed + "\n" + saved))
    found = emails_in(email["to"])
    to = found[0] if found else ""
    if to and to.lower() not in allowed:
        to = ""
    if not to:
        to = draft.to or (page.emails[0] if len(page.emails) == 1 else "")
    return {"to": to, "subject": email["subject"] or draft.subject, "body": email["body"]}


def draft_note(to, page):
    note = "I've put the email in the Email draft box above."
    if not to and len(page.emails) > 1:
        note += " Pick the recipient under To."
    elif not to:
        note += " Fill in the recipient under To."
    return note

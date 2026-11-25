"""Answer or email: deciding what a chat message asks for."""
from . import llm
from .jscompat import js_re, js_trim
from .prompts import build_messages

# A message with these words goes straight to the email step (saving the extra request); the email step still
# answers in plain text when the message turns out not to ask for an email. Messages without them go to the model.
STRONG_VERB = js_re(r"\b(write|draft|compose|rewrite|re-write|redo|rephrase|reword|revise|edit|polish|improve|shorten|lengthen|translate|reply|respond|schreib\w*|verfass\w*|formulier\w*|übersetz\w*|kürz\w*)\b", "i")
WEAK_VERB = js_re(r"\b(give me|send|need|want|help me|generate|create|prepare|put together|make me|get me|can i (?:get|have))\b", "i")
MAIL_NOUN = js_re(r"\b(e-?mails?|mails?|letter|message|note|anschreiben|bewerbung\w*|nachricht|follow[- ]?up|reply)\b(?!\s*address)", "i")
MAIL_OR_IT = js_re(r"\b(e-?mails?|mails?|letter|message|note|anschreiben|bewerbung\w*|nachricht|follow[- ]?up|reply|it|this|one|draft)\b(?!\s*address)", "i")
WRITE_TO = js_re(r"\b(write to|to e-?mail|e-?mail (?:him|her|them|the|prof|dr|mr|ms|mrs))\b", "i")
STARTS_WITH_MAIL = js_re(r"^(an? |the |cold |short )*(e-?mail|mail|cover letter|follow[- ]?up)\b(?!\s*address)", "i")
EDIT_CMD = js_re(r"^(make|keep|use|add|remove|drop|change|cut|trim|fix|tone|put|mention|say|sign|start|end|sound|less|more|replace|swap|switch|delete|don'?t|do not|without|too)\b|\b(shorter|longer|more formal|less formal|friendlier|in german|in english|auf deutsch|auf englisch)\b", "i")
QUESTION_START = js_re(r"^(what|whom|who|which|where|when|why|how|is|are|was|were|do|does|did|should|shall|can i|could i|would i|summari[sz]e|list|explain|tell me|compare)\b", "i")
ASKS_ME = js_re(r"^(can|could|would|will) you\b", "i")
CAN_I_GET = js_re(r"^(can|could) i (get|have)\b", "i")
ENDS_WITH_QUESTION = js_re(r"\?\s*$")


def wants_draft(text, has_draft):
    t = js_trim(text)
    # "what should I write in my email?" asks about writing; "can you write it?" asks for it
    question = QUESTION_START.search(t) and not ASKS_ME.search(t) and not CAN_I_GET.search(t)
    if question:
        return False
    if STRONG_VERB.search(t) and MAIL_OR_IT.search(t):
        return True
    if WEAK_VERB.search(t) and MAIL_NOUN.search(t):
        return True
    if WRITE_TO.search(t):
        return True
    if STARTS_WITH_MAIL.search(t) and not ENDS_WITH_QUESTION.search(t):
        return True
    return bool(has_draft and EDIT_CMD.search(t) and not ENDS_WITH_QUESTION.search(t))


WRITE_EMAIL_TOOL = {
    "type": "function",
    "function": {
        "name": "write_email",
        "description": "Writes a new email or changes the current email draft. The email is written in a separate step, so do not write it here. "
                       "Use only when the user wants an email written or changed, not for questions about emails or for comments.",
        "parameters": {"type": "object", "properties": {}},
    },
}
MARKER_RE = js_re(r"<\s*write_email\b", "i")

# "baseUrl|model" of models whose server refused the write_email tool, while the server runs
no_tools = set()


async def route_or_answer(ctx):
    """The chat request, which either answers or asks for an email. The tool is tried first; when the server refuses it
    (a client error such as "does not support tools") and the same request works without it, the marker is used for
    this model from then on."""
    key = ctx.settings.base_url + "|" + ctx.settings.model
    if key not in no_tools:
        try:
            r = await llm.call_llm(ctx.settings, build_messages(ctx, "chat"), [WRITE_EMAIL_TOOL])
            return {**r, "write_email": "write_email" in r["tool_calls"], "via": "tool"}
        except llm.LlmError as e:
            if not e.status or e.status < 400 or e.status >= 500 or e.status in (401, 403, 429):
                raise
            r = await llm.call_llm(ctx.settings, build_messages(ctx, "marker"))
            no_tools.add(key)
            return {**r, "write_email": bool(MARKER_RE.search(r["content"])), "via": "marker"}
    r = await llm.call_llm(ctx.settings, build_messages(ctx, "marker"))
    return {**r, "write_email": bool(MARKER_RE.search(r["content"])), "via": "marker"}

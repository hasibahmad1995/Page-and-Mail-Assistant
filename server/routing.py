"""Answer or email: deciding what a chat message asks for."""
from . import llm
from .jscompat import js_re
from .prompts import build_messages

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

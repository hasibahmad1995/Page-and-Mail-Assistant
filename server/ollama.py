"""Ollama's real context window for the model.

Model pages list the most a model can take (phi3: 131072), but Ollama runs it with OLLAMA_CONTEXT_LENGTH or its
default (16384 on the test machine), and that is where it starts forgetting. Ollama says which after a reply.
"""
import httpx

from .jscompat import js_re
from .llm import is_local

_V1 = js_re(r"\/v1$", "i")


async def detect_context(settings):
    """{"model", "size"} for the model Ollama has loaded, or None (another local server, an older Ollama, not local)."""
    base_url, model = settings.base_url, settings.model
    if not is_local(base_url) or not model:
        return None
    try:
        # /api/ps lists the models Ollama has loaded right now, with the context size it gave each
        async with httpx.AsyncClient(timeout=10) as client:
            res = await client.get(_V1.sub("", base_url.rstrip("/")) + "/api/ps")
        if res.status_code != 200:
            return None
        data = res.json()
        full = model if ":" in model else model + ":latest"
        for m in data.get("models") or []:
            if model in (m.get("name"), m.get("model")) or full in (m.get("name"), m.get("model")):
                size = m.get("context_length")
                return {"model": model, "size": size} if isinstance(size, int) and size > 0 else None
        return None
    except (httpx.HTTPError, ValueError, AttributeError):
        return None

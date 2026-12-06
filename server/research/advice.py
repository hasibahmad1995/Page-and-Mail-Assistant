"""Finding advice for an email before it is written: for its kind, and on how writing sounds human.

Email: one AI call names the kind of email the user wants AND compares it with the saved kinds, picking the
same kind by number or 0 (the AI compares meaning, so any wording works; no word lists, no extra call).
  - saved, under 90 days old: reuse it.
  - saved, older: use it now, and research again in the background to replace it.
  - not saved: research now (about 1-2 minutes, only the first time), save it, use it.
Natural writing: one guide, researched for the first paid email, saved, and reused for every later one. It is looked
up at the same time as the email advice (graph.py, find_advice), so after the first time it adds no wait.

When research is not set up (no key) or fails, the email is still written, and a note says why.
When the saved list grows long (about 50+ kinds), embeddings could first shortlist the closest 10 (future work).
"""
import asyncio
import logging
from urllib.parse import urlsplit

from pydantic import BaseModel, Field

from .. import llm
from . import config, guides
from .agent import NATURAL_KIND, ResearchFailed, research
from .safety import FENCE_RULE, fence

log = logging.getLogger("research")

KIND_INSTRUCTION = """The user wants an email written. Read their request below.

1. kind: name the kind of email in one general line: its purpose and who reads it, for example
   "a thank-you email after a job interview". No names of people, companies or places.
2. same_as: compare it with the saved kinds below. If one is the same kind of email (the same purpose and the
   same kind of reader), give its number. If none is, give 0.

SAVED KINDS
{saved}

The request includes a web page. {fence_rule}

REQUEST
{request}"""

NOT_SET_UP = "Advice from the web is not set up: add SAFE_BROWSING_API_KEY (and TAVILY_API_KEY) to server/.env."
NATURAL_FAILED = "The web advice on how to sound like a person could not be found, so the email was written without it."

# A research reply needs about 1,000 tokens. The limit only stops a runaway call: one merge call ran 6 minutes and
# then failed (2 Dec 2026). Thinking and answer count together toward it.
MAX_TOKENS = 16_000
# OpenRouter's setting for "no thinking". Each provider names it differently and OpenAI refuses settings it does
# not know, so it is sent to OpenRouter only. On the same 18 pages (DeepSeek, 2 Dec 2026) it gave the same 12 tips,
# with the advice step 54 s -> 3 s and the merge 68 s -> 3 s.
NO_THINKING = {"reasoning": {"effort": "none"}}


def is_openrouter(base_url: str) -> bool:
    host = (urlsplit(base_url or "").hostname or "").lower()
    return host == "openrouter.ai" or host.endswith(".openrouter.ai")


def research_model(settings):
    """The model in the user's Settings, set up for research: the length limit, and thinking off on OpenRouter.
    Writing the email uses the plain model."""
    options = {"max_tokens": MAX_TOKENS}
    if is_openrouter(settings.base_url):
        options["extra_body"] = NO_THINKING
    return llm.chat_model(settings, **options)


class KindPick(BaseModel):
    kind: str = Field(description="one general line naming the kind of email")
    same_as: int = Field(description="the number of the same saved kind, or 0")


_db = None
_refreshing: set[int] = set()       # guides being researched again in the background
_tasks: set[asyncio.Task] = set()   # kept so a running background task is not removed from memory


def open_db():
    global _db
    if _db is None:
        _db = guides.connect()
    return _db


def request_text(ctx) -> str:
    """What the AI reads to name the kind: the page's title, address and start, the draft subject, the chat."""
    p = ctx.page
    lines = [f"Page title: {p.title}", f"Page address: {p.url}", fence(p.text[:2000])]
    if ctx.draft.subject.strip():
        lines.append(f"Current draft subject: {ctx.draft.subject}")
    lines += [f"{m.role}: {m.content[:1000]}" for m in ctx.messages[-4:]]
    return "\n".join(lines)


async def pick_kind(model, ctx, saved: list[dict]) -> tuple[str, dict | None]:
    """Returns (the kind's name, the saved {"id", "kind"} that is the same kind, or None)."""
    listing = "\n".join(f"{n}. {s['kind']}" for n, s in enumerate(saved, 1)) or "(none yet)"
    out = await model.with_structured_output(KindPick).ainvoke(
        KIND_INSTRUCTION.format(saved=listing, request=request_text(ctx), fence_rule=FENCE_RULE))
    n = out.same_as
    return out.kind.strip(), (saved[n - 1] if 1 <= n <= len(saved) else None)    # any other number means "none"


async def _research_and_save(db, model, topic, kind, natural=False, replace=None, searcher=None):
    advice, sources = await research(model, kind, natural=natural, searcher=searcher)
    return guides.get(db, guides.save(db, topic, kind, advice, sources, replace=replace))


def _refresh_later(db, model, guide, searcher=None):
    """Researches an old guide again in the background; the reply does not wait for it."""
    if guide["id"] in _refreshing:
        return
    _refreshing.add(guide["id"])

    async def run():
        try:
            await _research_and_save(db, model, guides.EMAIL, guide["kind"], replace=guide["id"], searcher=searcher)
        except Exception as e:                                       # noqa: BLE001  the old guide stays
            log.warning("background research for %r failed: %s", guide["kind"], type(e).__name__)
        finally:
            _refreshing.discard(guide["id"])

    task = asyncio.create_task(run())
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)


def _failed(e) -> str:
    if isinstance(e, ResearchFailed):
        return f"Research found no advice ({e}), so the email was written without it."
    if isinstance(e, llm.LlmError):
        return "The model could not finish the research, so the email was written without web advice."
    return f"Research stopped ({type(e).__name__}), so the email was written without web advice."


async def email_advice(ctx, searcher=None) -> dict:
    """Returns {"guide": the saved guide or None, "researched": True if it was researched now, "note": ""}."""
    if not config.keys_ready():
        return {"guide": None, "researched": False, "note": NOT_SET_UP}
    if not ctx.settings.base_url or not ctx.settings.model:
        raise llm.LlmError("no_settings")
    db, model = open_db(), research_model(ctx.settings)
    try:
        kind, same = await pick_kind(model, ctx, guides.kinds(db))
        if same:
            guide = guides.get(db, same["id"])
            if guides.is_old(guide):
                _refresh_later(db, model, guide, searcher)
            return {"guide": guide, "researched": False, "note": ""}
        if not kind:
            return {"guide": None, "researched": False, "note": "The model could not name the kind of email."}
        guide = await _research_and_save(db, model, guides.EMAIL, kind, searcher=searcher)
        return {"guide": guide, "researched": True, "note": ""}
    except Exception as e:                                           # noqa: BLE001  the email is still written
        log.warning("email advice failed: %s", type(e).__name__)
        return {"guide": None, "researched": False, "note": _failed(e)}


async def natural_advice(ctx, searcher=None) -> dict:
    """The natural-writing guide for the writer: researched for the first paid email, then reused (a database read).
    Returns {"guide", "researched", "note"} like email_advice."""
    db = open_db()
    guide = guides.natural(db)
    if guide:
        return {"guide": guide, "researched": False, "note": ""}
    if not config.keys_ready():
        return {"guide": None, "researched": False, "note": NOT_SET_UP}
    try:
        guide = await _research_and_save(db, research_model(ctx.settings), guides.NATURAL, NATURAL_KIND,
                                         natural=True, searcher=searcher)
        return {"guide": guide, "researched": True, "note": ""}
    except Exception as e:                                           # noqa: BLE001  the email is still written
        log.warning("natural-writing research failed: %s", type(e).__name__)
        return {"guide": None, "researched": False, "note": NATURAL_FAILED}

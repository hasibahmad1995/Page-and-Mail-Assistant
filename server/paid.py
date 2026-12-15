"""Paid mode: the app's own models instead of the model in the user's Settings.

Three models on the same address and key: PAID_MODEL for the router, page answers and web research,
PAID_WRITER_MODEL for the email agent (research/email_agent.py), and PAID_JUDGE_MODEL for the judge of the agent's
proof (research/proof_judge.py), a different model so that it never judges its own writing. The names and the
address are here in the code. The secret key is not: code goes to GitHub, so the key is read
from server/.env (OPENROUTER_API_KEY) on the server. The user's saved info and max page size are kept.

Later (planned): rate limits per user and a spending cap, because every paid request is paid by the app.
"""
import os

from . import llm
from .models import Settings
from .research import config as _config  # noqa: F401  loads server/.env

PAID_BASE_URL = "https://openrouter.ai/api/v1"
PAID_MODEL = "deepseek/deepseek-v4.1-flash"          # the router, page answers, web research
PAID_WRITER_MODEL = "z-ai/glm-5.3-flash"              # the email agent: asks for missing facts, writes and proves the email
# GLM's hidden thinking took most of the time (1,700 to 9,000 tokens a call). "low" cut a written email from
# 28-46 s to 11-18 s, with no true sentence removed (4 requests, 8 Dec 2026). GLM refuses "none" (HTTP 400).
WRITER_THINKING = {"reasoning": {"effort": "low"}}
# The judge: Haiku found 27-28 of 29 sentences that need proof and flagged no harmless one; GPT-5.4 mini and
# DeepSeek found fewer (8 Dec 2026, 11 emails, 3 runs each).
PAID_JUDGE_MODEL = "anthropic/claude-haiku-5.5"
# The model can take about 1 million tokens, but every token is paid by the app, so a request is planned for
# at most this many (the page is cut to fit, as for any other model).
PAID_CTX_WINDOW = 128_000
# The usage terms the user must accept before paid mode works (the text is in sidepanel.html, under Paid mode).
# A new version asks every user again. Must match TERMS_VERSION in src/config.js.
TERMS_VERSION = "2026-12-03"


def paid_key() -> str:
    return os.getenv("OPENROUTER_API_KEY", "")


def use_our_model(ctx):
    """The same request with the app's model. Raises LlmError("terms_not_accepted") when the user has not accepted
    this version of the usage terms, and LlmError("paid_not_set_up") when the server has no key: only the owner can
    see that one, when server/.env is missing on a new server."""
    if ctx.terms_version != TERMS_VERSION:
        raise llm.LlmError("terms_not_accepted")
    key = paid_key()
    if not key:
        raise llm.LlmError("paid_not_set_up")
    s = Settings(base_url=PAID_BASE_URL, api_key=key, model=PAID_MODEL, temperature="",
                 max_page=ctx.settings.max_page, profile=ctx.settings.profile)
    return ctx.model_copy(update={"settings": s, "ctx_window": PAID_CTX_WINDOW})


def prepare(ctx):
    return use_our_model(ctx) if ctx.paid else ctx


def writer_settings(ctx):
    """The model that writes the email. Paid: the app's writer model (the email agent), on the same address and key
    as the app's model. Free: the user's own model, unchanged."""
    return ctx.settings.model_copy(update={"model": PAID_WRITER_MODEL}) if ctx.paid else ctx.settings


def judge_settings(ctx):
    """Paid mode only: the judge of the email agent's proof, on the same address and key."""
    return ctx.settings.model_copy(update={"model": PAID_JUDGE_MODEL})

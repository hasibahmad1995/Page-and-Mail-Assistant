import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from server.models import Context  # noqa: E402

FILES = ROOT / "tests" / "files"


def make_ctx(page=None, settings=None, messages=None, draft=None, files=None, ctx_window=0):
    """A request context like the one the panel sends, with defaults for everything not given."""
    return Context.model_validate({
        "settings": settings or {},
        "ctxWindow": ctx_window,
        "page": page or {"title": "t", "url": "u", "text": "page", "emails": []},
        "messages": messages or [],
        "draft": draft or {},
        "files": files or [],
    })


def pytest_configure(config):
    config.addinivalue_line("markers", "needs_ollama: needs Ollama running with phi3 loaded")


@pytest.fixture
def ctx():
    return make_ctx


@pytest.fixture
def web():
    """A fake internet (fakeweb.py) for the web research tests."""
    from .fakeweb import FakeWeb
    return FakeWeb()


@pytest.fixture(autouse=True)
def no_real_research(monkeypatch):
    """Tests never use the real keys in server/.env, and each test gets its own empty guide database in memory."""
    from server.research import advice, guides
    monkeypatch.setenv("TAVILY_API_KEY", "")
    monkeypatch.setenv("SAFE_BROWSING_API_KEY", "")
    monkeypatch.setenv("OPENROUTER_API_KEY", "")      # paid mode: tests that need it set a fake key
    monkeypatch.setattr(advice, "_db", guides.connect(":memory:"))
    monkeypatch.setattr(advice, "_refreshing", set())

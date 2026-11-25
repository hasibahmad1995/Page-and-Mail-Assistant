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

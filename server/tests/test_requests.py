"""What is sent to the AI: the prompt parts, the temperature, the API key, and the error texts
(was tests/unit/temperature.js and part of unit3.js)."""
import json

import httpx
import pytest

from server import llm
from server.models import Settings
from server.prompts import build_messages

LOCAL = "http://localhost:11434/v1"


def s(base_url, temperature, **kw):
    return Settings(base_url=base_url, model="m", temperature=temperature, **kw)


def test_cv_always_letters_only_for_emails(ctx):
    c = ctx(files=[{"name": "CV.pdf", "kind": "cv", "text": "CV TEXT"}, {"name": "Letter.docx", "kind": "letter", "text": "LETTER TEXT"}])
    chat, mail = build_messages(c, "chat")[0]["content"], build_messages(c, "email")[0]["content"]
    assert ("CV TEXT" in chat, "LETTER TEXT" in chat) == (True, False)
    assert ("CV TEXT" in mail, "LETTER TEXT" in mail) == (True, True)


@pytest.mark.parametrize("settings, want", [
    (s(LOCAL, "0.7"), 0.7), (s(LOCAL, "0"), 0), (s(LOCAL, " 1.2 "), 1.2), (s(LOCAL, 0.3), 0.3), (s(LOCAL, ""), None),
    (Settings(base_url=LOCAL, model="m"), None), (s(LOCAL, "abc"), None), (s("http://127.0.0.1:8080/v1", "0.4"), 0.4),
    (s("https://api.openai.com/v1", "0.4"), None), (s("https://localhost.example.com/v1", "0.4"), None), (s("", "0.4"), None)],
    ids=["local 0.7", "local 0 is a value", "local spaces", "local number", "local empty", "local not set", "local text",
         "127.0.0.1 is local", "cloud: saved not sent", "cloud lookalike host", "no URL"])
def test_sent_temperature(settings, want):
    assert llm.sent_temperature(settings) == want


MSGS = [{"role": "user", "content": "hi"}]


def payload(settings, tools=None):
    m = llm.chat_model(settings, tools)
    return m.bound._get_request_payload(MSGS, **m.kwargs) if tools else m._get_request_payload(MSGS)


def test_body_without_temperature():
    assert "temperature" not in payload(s(LOCAL, ""))


def test_body_with_temperature():
    assert payload(s(LOCAL, "0.7"))["temperature"] == 0.7


def test_body_with_tools():
    assert payload(s(LOCAL, ""), [{"type": "function", "function": {"name": "t", "parameters": {}}}])["tools"][0]["function"]["name"] == "t"


def test_cloud_body_has_no_temperature():
    assert "temperature" not in payload(s("https://api.openai.com/v1", "0.4"))


@pytest.fixture
def recorder(monkeypatch):
    """Replaces the network: every request is recorded and answered with "ok"."""
    sent = []

    def handler(request):
        sent.append({"url": str(request.url), "body": json.loads(request.content), "headers": dict(request.headers)})
        return httpx.Response(200, json={"choices": [{"message": {"role": "assistant", "content": "ok"}}]})

    monkeypatch.setattr(llm, "_http", httpx.AsyncClient(transport=httpx.MockTransport(handler), event_hooks={"request": [llm._drop_placeholder_key]}))
    return sent


async def test_call_default_no_temperature(recorder):
    await llm.call_llm(s(LOCAL, ""), MSGS)
    assert "temperature" not in recorder[-1]["body"]
    assert recorder[-1]["url"] == LOCAL + "/chat/completions"


async def test_call_local_value_sent(recorder):
    await llm.call_llm(s(LOCAL, "0.2"), MSGS)
    assert recorder[-1]["body"]["temperature"] == 0.2


async def test_call_cloud_not_sent(recorder):
    await llm.call_llm(s("https://api.example.com/v1", "0.2", api_key="k"), MSGS)
    assert "temperature" not in recorder[-1]["body"]


async def test_api_key_sent_only_when_given(recorder):
    await llm.call_llm(s(LOCAL, ""), MSGS)
    assert "authorization" not in recorder[-1]["headers"]
    await llm.call_llm(s("https://api.example.com/v1", "", api_key="k"), MSGS)
    assert recorder[-1]["headers"]["authorization"] == "Bearer k"


def test_hint_shown_when_temperature_sent():
    assert "clear it in Settings" in llm.friendly_error(llm.LlmError(status=400, body="bad request"), s(LOCAL, "0.2"))["text"]


def test_hint_not_shown_when_empty():
    assert "temperature" not in llm.friendly_error(llm.LlmError(status=400, body="bad request"), s(LOCAL, ""))["text"].lower()

"""Talking to the model through LangChain: the request, the temperature, and plain-language errors."""
import json
import math

import httpx
import openai
from langchain_openai import ChatOpenAI

from .config import REQUEST_TIMEOUT_S
from .jscompat import js_number, js_re, js_trim


class LlmError(Exception):
    """A failed request. code: a name for errors without an HTTP status; status and body: the provider's answer."""

    def __init__(self, code="", status=0, body=""):
        super().__init__(code or "HTTP " + str(status))
        self.code = code
        self.status = status
        self.body = body


_LOCAL = js_re(r"\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|\/|$)", "i")


def is_local(url):
    return bool(_LOCAL.search(url or ""))


def sent_temperature(settings):
    """The temperature the user typed, as a number, or None. It is sent only to a local server: there the format is
    known (Ollama took 0, 0.5, 2, 5 and -1 in a test, and refused text), while hosted models may refuse any value."""
    t = settings.temperature
    if t is None or not is_local(settings.base_url):
        return None
    if isinstance(t, str):
        t = js_trim(t)
        if not t:
            return None
    n = js_number(t)
    return n if math.isfinite(n) else None


# Without an API key nothing is sent in the Authorization header (as before); the OpenAI client needs some key, so a
# placeholder is given and its header removed again before the request leaves.
_NO_KEY = "no-key"


async def _drop_placeholder_key(request):
    if request.headers.get("authorization") == "Bearer " + _NO_KEY:
        del request.headers["authorization"]


_http = None


def _http_client():
    # one connection pool for all requests
    global _http
    if _http is None:
        _http = httpx.AsyncClient(timeout=REQUEST_TIMEOUT_S, event_hooks={"request": [_drop_placeholder_key]})
    return _http


def chat_model(settings, tools=None, **options):
    """The LangChain chat model for the user's settings; with tools, the model may call them instead of answering.
    options: more ChatOpenAI settings, for example max_tokens and extra_body (used by the web research)."""
    temperature = sent_temperature(settings)
    model = ChatOpenAI(
        model=settings.model,
        base_url=settings.base_url.rstrip("/"),
        api_key=settings.api_key or _NO_KEY,
        timeout=REQUEST_TIMEOUT_S,
        max_retries=0,
        http_async_client=_http_client(),
        **({"temperature": temperature} if temperature is not None else {}),
        **options,
    )
    return model.bind_tools(tools) if tools else model


async def call_llm(settings, messages, tools=None):
    """messages: [{"role", "content"}]. Returns {"content", "tool_calls" (names of the tools the model called), "usage"}."""
    if not settings.base_url or not settings.model:
        raise LlmError("no_settings")
    try:
        msg = await chat_model(settings, tools).ainvoke(messages)
    except (AttributeError, KeyError, IndexError, TypeError):
        raise LlmError("empty")   # a JSON answer without a reply in it
    except Exception as e:
        err = service_error(e)
        if err is None:
            raise
        raise err from e
    tool_calls = [c["name"] for c in (msg.tool_calls or []) + (msg.invalid_tool_calls or []) if c.get("name")]
    content = msg.content if isinstance(msg.content, str) else ""
    if not js_trim(content) and not tool_calls:
        raise LlmError("empty")
    usage = (msg.response_metadata or {}).get("token_usage") or None
    return {"content": content, "tool_calls": tool_calls,
            "usage": {"prompt_tokens": usage["prompt_tokens"]} if usage and isinstance(usage.get("prompt_tokens"), int) else None}


def service_error(e):
    """The LlmError for an error from the AI service, or None when e is not one."""
    if isinstance(e, openai.APITimeoutError):
        return LlmError("timeout")
    if isinstance(e, openai.APIConnectionError):
        return LlmError("network")
    if isinstance(e, openai.APIStatusError):
        return LlmError(status=e.status_code, body=_text_of(e.response)[:1000])
    if isinstance(e, (json.JSONDecodeError, openai.APIResponseValidationError)):
        return LlmError("not_json")
    return None


def _text_of(response):
    try:
        return response.text
    except Exception:
        return ""


_SAYS_MODEL = js_re(r"model", "i")
_SAYS_TOO_LONG = js_re(r"context|token|too long|maximum|length", "i")


def friendly_error(e, settings):
    """One plain-language notice. kind "setup": provider settings or connection; "request": a single call failed."""
    local = is_local(settings.base_url)
    body = getattr(e, "body", "") or ""
    model_msg = ("The model \"" + settings.model + "\" wasn't found. Check the Model ID in Settings" +
                 (" (run ollama list in a terminal to see installed models)." if local
                  else "; copy the exact ID from your provider's model list."))

    def setup(text):
        return {"kind": "setup", "text": text, "open_settings": True}

    def request(text):
        return {"kind": "request", "text": text, "open_settings": False}

    code = getattr(e, "code", "")
    if code == "no_settings":
        return setup("Set up your AI provider first: fill in Base URL and Model ID in Settings, then press Save.")
    if code == "not_json":
        return setup("The Base URL doesn't lead to an AI service. Check it in Settings; it usually ends in /v1.")
    if code == "empty":
        return request("The model sent back an empty answer. Try again, or pick another model in Settings.")
    if code == "timeout":
        return request("The model took more than 3 minutes to answer. Local models can be slow on long pages: try again, or use a faster model.")
    if code == "network":
        return (setup("Can't reach Ollama. Make sure Ollama is running (its llama icon is in the system tray) and the Base URL is http://localhost:11434/v1.")
                if local else setup("Can't reach the AI provider. Check your internet connection and the Base URL in Settings."))
    s = getattr(e, "status", 0)
    if s:
        if s == 401:
            return setup("Your API key wasn't accepted. Paste a valid key in Settings and press Save.")
        if s == 402:
            return setup("Your provider account is out of credit. Add credit with your provider, or switch provider in Settings.")
        if s == 403:
            # the server calls Ollama without a browser origin, so OLLAMA_ORIGINS (needed before 25 Nov) plays no part
            return (request("The local AI server refused the request. Check that the Base URL in Settings points to Ollama.")
                    if local else setup("The provider refused access. Check that your API key is valid and allowed to use this model."))
        if s == 404:
            return setup(model_msg if _SAYS_MODEL.search(body) else "The Base URL looks wrong. Check it in Settings; it usually ends in /v1.")
        if s in (408, 504):
            return request("The provider took too long to answer. Try again in a moment.")
        if s == 429:
            return request("The provider is limiting requests right now (too many requests, or your quota is used up). Wait a minute and try again.")
        if s >= 500:
            return request("The AI provider is having problems right now. Try again in a minute.")
        if _SAYS_TOO_LONG.search(body):
            return request("The page and chat are too long for this model. Use Forget on older answers or press Clear memory, then try again, or use a model with a larger context.")
        if _SAYS_MODEL.search(body):
            return setup(model_msg)
        return request("The provider couldn't handle this request. Check the Model ID in Settings and try again." +
                       (" If you set a temperature, clear it in Settings." if sent_temperature(settings) is not None else ""))
    return request("Something went wrong while talking to the AI provider. Check your Settings and try again.")

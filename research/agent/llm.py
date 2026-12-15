"""The AI model, reached through OpenRouter. The key comes from research/.env and is never printed."""
import os

from langchain_openai import ChatOpenAI, OpenAIEmbeddings

from . import config  # noqa: F401  (loads research/.env)

OPENROUTER_URL = "https://openrouter.ai/api/v1"
MODEL = "deepseek/deepseek-v4.1-flash"


def make_model(model: str = MODEL, temperature: float = 0, think: int | None = None,
               max_out: int | None = None, reasoning: dict | None = None) -> ChatOpenAI:
    """think: the most tokens the model may spend thinking before it answers (None = no limit).
    max_out: the most tokens of thinking plus answer together. A stuck call then stops early and costs little.
    reasoning: OpenRouter's thinking setting as it is, e.g. {"effort": "low"}, {"effort": "none"} or
    {"enabled": False}. It replaces think (OpenRouter takes an effort or a token limit, not both).
    """
    extra = {"usage": {"include": True}}                                  # OpenRouter adds the cost
    if reasoning is not None:
        extra["reasoning"] = reasoning
    elif think:
        extra["reasoning"] = {"max_tokens": think}
    return ChatOpenAI(base_url=OPENROUTER_URL, api_key=os.getenv("OPENROUTER_API_KEY", ""), model=model,
                      temperature=temperature, max_tokens=max_out, extra_body=extra)


EMBEDDING_MODEL = "openai/text-embedding-3-small"


def make_embedder() -> OpenAIEmbeddings:
    """Turns text into numbers that stand for its meaning, through OpenRouter with the same key.
    check_embedding_ctx_length=False: send the text as it is (OpenRouter takes text, not OpenAI token numbers).
    """
    return OpenAIEmbeddings(base_url=OPENROUTER_URL, api_key=os.getenv("OPENROUTER_API_KEY", ""),
                            model=EMBEDDING_MODEL, check_embedding_ctx_length=False)

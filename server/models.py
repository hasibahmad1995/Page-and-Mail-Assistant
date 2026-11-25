"""The shape of every request and reply between the side panel and the server.

The panel sends everything a request needs (settings, page, chat, draft, files) each time: the server keeps nothing,
just as the AI model keeps nothing between requests. Field names are camelCase on the wire (as in JavaScript) and
snake_case in Python.
"""
from typing import Literal, Optional, Union

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class Model(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Settings(Model):
    base_url: str = ""
    api_key: str = ""           # used for this request only, never stored
    model: str = ""
    temperature: Union[str, float, None] = ""
    max_page: Union[str, float, None] = ""
    profile: str = ""           # the user's saved info


class Page(Model):
    title: str = ""
    url: str = ""
    text: str = ""
    emails: list[str] = []      # real addresses found on the page by the panel


class Message(Model):
    role: Literal["user", "assistant"]
    content: str


class Draft(Model):
    to: str = ""
    subject: str = ""
    body: str = ""


class FileItem(Model):
    name: str
    kind: Literal["cv", "letter", "instructions"]
    text: str


class Context(Model):
    settings: Settings
    ctx_window: float = 0       # the model's context window in tokens, 0 when unknown
    page: Page
    messages: list[Message] = []
    draft: Draft = Draft()
    files: list[FileItem] = []


class ChatRequest(Context):
    text: str                   # the new message (also the last one in messages)


class HumanizeRequest(Context):
    pass                        # draft holds the text boxes as they are now


class CheckRequest(Model):
    body: str
    context: Optional[Context] = None   # only needed for the old-letter warning


class FromTextRequest(Context):
    text: str                   # a chat reply that looks like an email


class Usage(Model):
    prompt_tokens: int


class OllamaCtx(Model):
    model: str
    size: int


class Reply(Model):
    usage: Optional[Usage] = None
    ollama_ctx: Optional[OllamaCtx] = None


class ChatReply(Reply):
    kind: Literal["answer", "email"]
    route: str                  # what sent the message to the email step: "words", "tool" or "marker"
    text: str = ""              # answer: the text for the chat
    offer_draft: bool = False   # answer: it looks like an email (Move to draft box / Discard)
    draft: Optional[Draft] = None   # email: the checked draft
    note: str = ""              # email: the short note for the chat


class DraftReply(Reply):
    draft: Draft
    layout: Literal["email", "unexpected"]


class FactReport(Model):
    dropped: list[str]
    added: list[str]
    phrases: list[int] = []     # machine-sounding phrases before and after


class HumanizeReply(Reply):
    changed: bool
    draft: Optional[Draft] = None
    report: Optional[FactReport] = None


class Phrase(Model):
    text: str
    index: int


class CheckReply(Model):
    phrases: list[Phrase]
    leaks: list[str]


class PagePlan(Model):
    limit: float
    by_window: bool


class FileText(Model):
    text: str


class ErrorInfo(Model):
    kind: Literal["setup", "request", "file"]
    text: str
    open_settings: bool = False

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


def _advice(found: Optional[dict]):
    g = (found or {}).get("guide")
    return Advice(kind=g["kind"], made=g["made"], researched=found["researched"], items=g["advice"],
                  sources=g["sources"]) if g else None


def advice_fields(found: Optional[dict], natural: Optional[dict] = None) -> dict:
    """The advice, natural_advice and advice_note fields of a reply, from research/advice.py's
    {"guide", "researched", "note"} for the email's kind and for natural writing. A note both share is said once."""
    if not found and not natural:
        return {}
    notes = []
    for n in ((found or {}).get("note"), (natural or {}).get("note")):
        if n and n not in notes:
            notes.append(n)
    return {"advice": _advice(found), "natural_advice": _advice(natural), "advice_note": " ".join(notes) or None}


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
    # paid mode (server/paid.py): the app's own model, web advice, and questions to the user when facts are missing
    paid: bool = False
    ask_rounds: int = 0         # how many times the questions were asked for this email so far
    just_write: bool = False    # the user pressed "Just write it": write now, ask nothing
    answering: bool = False     # this chat message answers the questions
    terms_version: str = ""     # the version of the paid-mode usage terms the user accepted (paid.TERMS_VERSION)
    # paid mode: the body the AI last put in the draft box; the draft's other sentences the user typed. None
    # (an older panel): unknown, so no sentence of the draft counts as typed by the user
    ai_draft: Optional[str] = None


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


class AdviceItem(Model):
    section: Literal["content", "tone"]
    text: str
    sources: list[str]          # the addresses of the pages that gave this advice


class Source(Model):
    url: str
    title: str = ""


class Advice(Model):
    """The web advice the writer used (research/advice.py), shown in the panel with its sources."""
    kind: str
    made: str                   # the date the research ran
    researched: bool            # True: researched for this request; False: reused from the saved guides
    items: list[AdviceItem]
    sources: list[Source]


class Reply(Model):
    usage: Optional[Usage] = None
    ollama_ctx: Optional[OllamaCtx] = None
    advice: Optional[Advice] = None
    natural_advice: Optional[Advice] = None   # paid mode: the web advice on natural writing the writer used
    advice_note: Optional[str] = None   # why there is no web advice (not set up, or research failed)
    safety_note: Optional[str] = None   # paid mode: what the guard or the email agent changed or could not do


class Question(Model):
    """Paid mode: one question of the email agent; the panel shows it as a field of a form."""
    text: str
    choices: list[str] = []     # the likely answers, shown as buttons; empty: a text box only


class ChatReply(Reply):
    kind: Literal["answer", "email", "questions"]
    route: str                  # how the router was asked: "tool" or "marker"; "answering" when it was skipped
    questions: list[Question] = []   # questions: what the user is asked before the email is written (paid mode)
    text: str = ""              # answer: the text for the chat
    offer_draft: bool = False   # answer: it looks like an email (Move to draft box / Discard)
    draft: Optional[Draft] = None   # email: the checked draft
    note: str = ""              # email: the short note for the chat


class DraftReply(Reply):
    draft: Optional[Draft] = None   # None when questions come back instead (paid mode)
    layout: Optional[Literal["email", "unexpected"]] = None
    questions: list[Question] = []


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

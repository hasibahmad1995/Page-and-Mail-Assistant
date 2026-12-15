"""The local server the side panel talks to. Start it with start-server.bat, or:
    server\\.venv\\Scripts\\python -m uvicorn server.main:app --host 127.0.0.1 --port 8765

It listens only on this computer and answers only the extension (and local tools without a browser origin, such as
the tests). It keeps nothing: every request carries the settings, page, chat, draft and files it needs, and the API
key is used for that one request.
"""
from fastapi import FastAPI, File, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import guard, llm, paid
from .checks import letter_leaks
from .email_parse import checked_draft, extract_email, plain_email, saved_text
from .files import FileError, file_error, read_file_text
from .graph import chat_flow, draft_flow, humanize_old_flow, humanize_start
from .humanize import machine_phrases
from .models import (ChatReply, ChatRequest, CheckReply, CheckRequest, Context, Draft, DraftReply, ErrorInfo, FileText,
                     FromTextRequest, HumanizeReply, HumanizeRequest, PagePlan, Settings, advice_fields)
from .ollama import detect_context
from .prompts import page_plan

app = FastAPI(title="Page and Mail Assistant server")

EXTENSION_ORIGIN = r"^chrome-extension://[a-p]{32}$"
app.add_middleware(CORSMiddleware, allow_origin_regex=EXTENSION_ORIGIN, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


@app.middleware("http")
async def only_the_extension(request: Request, call_next):
    # A web page in the browser could also send requests to this computer; those carry the page's origin and are refused.
    origin = request.headers.get("origin")
    if origin and not origin.startswith("chrome-extension://"):
        return JSONResponse({"error": {"kind": "request", "text": "Only the extension may use this server."}}, status_code=403)
    return await call_next(request)


@app.exception_handler(llm.LlmError)
async def llm_failed(request: Request, e: llm.LlmError):
    # the endpoint keeps the request's settings on the request, for the wording of the message
    if getattr(request.state, "paid", False):
        info = ErrorInfo(**paid_error(e))
    else:
        info = ErrorInfo(**llm.friendly_error(e, getattr(request.state, "settings", None) or Settings()))
    return JSONResponse({"error": info.model_dump(by_alias=True)}, status_code=400 if e.code == "no_settings" else 502)


def paid_error(e):
    """In paid mode the model is the app's, so the user's Settings are never the cause."""
    if e.code == "paid_not_set_up":
        return {"kind": "request", "text": "Paid mode isn't set up on this server yet: the server's model key is "
                                           "missing from server/.env."}
    if e.code == "terms_not_accepted":
        return {"kind": "setup", "text": "Paid mode needs the usage terms accepted. Open Settings, read them under "
                                         "Paid mode, and tick \"I agree\".", "open_settings": True}
    why = e.code or ("HTTP " + str(e.status))
    print("[Page and Mail Assistant] paid model failed:", why)
    return {"kind": "request", "text": "The paid model couldn't answer right now (" + why + "). Try again in a moment."}


def start(req, request):
    """Paid mode swaps in the app's model; the request remembers it for the wording of errors."""
    request.state.paid = req.paid
    req = paid.prepare(req)
    request.state.settings = req.settings
    return req


def safety_note(s):
    return " ".join(s.get("notes") or []) or None


async def ollama_context(ctx):
    # Ollama can say what context it runs the model with once the model is loaded, i.e. after a reply
    return await detect_context(ctx.settings)


@app.get("/health")
async def health():
    return {"ok": True}


@app.post("/chat", response_model=ChatReply, response_model_exclude_none=True)
async def chat(req: ChatRequest, request: Request):
    req = start(req, request)
    s = await chat_flow.ainvoke({"ctx": req, "text": req.text})
    r = s["result"]
    note = safety_note(s)
    text = r.get("text", "") + ("\n\n(" + note + ")" if note and r["kind"] == "answer" else "")
    return ChatReply(kind=r["kind"], route=s.get("route", "answering"), text=text, safety_note=note,
                     offer_draft=r.get("offer_draft", False), draft=r.get("draft"), note=r.get("note", ""),
                     questions=r.get("questions", []), usage=s.get("usage"), ollama_ctx=await ollama_context(req),
                     **advice_fields(s.get("advice"), s.get("natural")))


@app.post("/draft", response_model=DraftReply, response_model_exclude_none=True)
async def draft(req: Context, request: Request):
    req = start(req, request)
    s = await draft_flow.ainvoke({"ctx": req})
    if s.get("refused"):
        return JSONResponse({"error": {"kind": "request", "text": guard.REFUSAL}}, status_code=400)
    if s.get("failed"):     # paid mode: no email; the panel shows the text as a notice and keeps the draft
        return JSONResponse({"error": {"kind": "request", "text": s["failed"]}}, status_code=502)
    return DraftReply(draft=s.get("draft"), layout=s.get("layout"), questions=s.get("questions") or [],
                      safety_note=safety_note(s),
                      usage=s.get("usage"), ollama_ctx=await ollama_context(req),
                      **advice_fields(s.get("advice"), s.get("natural")))


HUMANIZE_PAID = ("Humanize is only in free mode. In paid mode the email is written to sound like a person from the "
                 "start, with web advice on natural writing.")


@app.post("/humanize", response_model=HumanizeReply, response_model_exclude_none=True)
async def humanize(req: HumanizeRequest, request: Request):
    if req.paid:    # the panel hides the button in paid mode; this answers an old panel
        return JSONResponse({"error": {"kind": "request", "text": HUMANIZE_PAID}}, status_code=400)
    req = start(req, request)
    s = await humanize_old_flow.ainvoke(humanize_start(req))
    return HumanizeReply(**s["result"], ollama_ctx=await ollama_context(req))


@app.post("/check", response_model=CheckReply)
async def check(req: CheckRequest):
    return CheckReply(phrases=machine_phrases(req.body), leaks=letter_leaks(req.body, req.context) if req.context else [])


@app.post("/email-from-text")
async def email_from_text(req: FromTextRequest):
    """"Move to draft box": an email the model wrote in the chat, checked like any other draft, or null."""
    email = extract_email(req.text) or plain_email(req.text)
    if not email:
        return {"draft": None}
    return {"draft": Draft(**checked_draft(email, req.page, req.messages, req.draft, saved_text(req))).model_dump(by_alias=True)}


@app.post("/page-plan", response_model=PagePlan)
async def plan(req: Context):
    if req.paid:   # the page limit follows the paid model's window; no key is needed for this
        req = req.model_copy(update={"ctx_window": paid.PAID_CTX_WINDOW})
    p = page_plan(req, "chat")
    return PagePlan(limit=p["limit"], by_window=p["by_window"])


@app.post("/files/read", response_model=FileText)
async def read_file(file: UploadFile = File(...)):
    try:
        return FileText(text=read_file_text(file.filename or "", file.content_type or "", await file.read()))
    except FileError as e:
        return JSONResponse({"error": {"kind": "file", "text": file_error(e.code, file.filename or "The file"), "code": e.code}}, status_code=422)

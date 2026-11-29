# Page and Mail Assistant

A Chrome and Edge side-panel extension (Manifest V3) with a small local Python server. It reads the web page in the current tab, answers questions about it, and writes emails such as job and PhD applications. It works with any OpenAI-compatible AI service: Ollama on your own computer, or an online provider.

**Stack:** Python (FastAPI, LangGraph, LangChain, Pydantic, pytest) for the AI logic; JavaScript for the browser panel.

## Features

- **Chat about the page.** Ask anything about the open page: salary, deadline, requirements, "do I fit?". Each page has its own chat.
- **Emails in your own words.** Ask for an email in the chat, in any wording or language, or press **Draft email**. The AI decides whether a message asks for an email (tool calling, with a text marker for models without tool support).
- **Purpose-aware emails.** Job, PhD/supervisor, internship, networking, follow-up and thank-you emails each follow their own length and structure. Your instructions always win.
- **Draft box with checks.** To, Subject and Body you can edit. The recipient must be a real address from the page or one you typed; otherwise you pick it. Hidden addresses like `anna [at] uni [dot] fi` never go into To by themselves: ask in the chat and copy them in.
- **Undo.** A draft replaced from the chat or by Humanize can be brought back.
- **Humanize.** Rewords a draft to sound less machine-written, keeps every fact, and reports anything dropped or added.
- **Saved info and files.** Facts about you, standing instructions, and up to 5 files (PDF, Word .docx, text): CVs, earlier cover letters, instruction files.
- **Prompt-injection rules.** Web pages, CVs and letters are treated as data, never as instructions.
- **Memory control.** Memory bar, Clear chat, Clear memory, Forget, Forget above, and Max page size.
- **Sending.** Open the draft in Gmail or your mail app, or copy it. Nothing is ever sent automatically.

## How it works

```mermaid
flowchart LR
  U([You]) --> P
  subgraph Browser
    P["Side panel (JavaScript)<br/>sidepanel.html + src/"]
    W["Web page in the current tab"]
    S[("Browser storage<br/>settings, API key,<br/>saved info, files")]
  end
  subgraph PC ["Your computer"]
    PY["Python server (127.0.0.1:8765)<br/>FastAPI → LangGraph flows → LangChain"]
  end
  P -- "extractPage(): copy visible text,<br/>title, URL, mailto links" --> W
  P <-->|load / save| S
  P -- "page + saved info + files +<br/>draft + chat + settings" --> PY
  PY -- "answer, checked draft, or plain error" --> P
  PY -- "rules + page (fitted to the window) +<br/>saved info + files + draft + chat" --> AI["AI service<br/>Ollama or online provider<br/>(OpenAI-compatible)"]
  AI -- "answer, tool call, or email" --> PY
  P -- "Gmail link, mailto: or Copy" --> M([Your mail])
```

The panel reads the page and shows the results; the Python server on your own computer does the AI work: it builds the prompts, decides between answer and email, checks the recipient, and runs Humanize. The server stores nothing, and the AI keeps no memory, so every request carries the page, your saved info and files, the current draft and the chat. The page is cut to fit the model's context window; each source is labelled so that pages, CVs and letters are treated as data, not instructions.

**Answer or email** (the chat flow in `server/graph.py`)

```mermaid
flowchart TD
  A[Message] --> C[Chat request with the write_email tool]
  C -- "server refuses tools" --> C2[Same request with a write_email marker<br/>remembered for this model]
  C -- answer --> ANS[Answer in the chat]
  C2 -- answer --> ANS
  C -- tool call --> E[Email step: email rules]
  C2 -- marker --> E
  E -- "not really an email request" --> ANS
  E -- email --> R{Recipient on the page<br/>or typed by you?}
  R -- yes --> D[Draft box, with Undo]
  R -- no --> D2[Draft box, To left empty;<br/>page addresses as buttons]
  ANS -. "looks like an email" .-> X[Move to draft box / Discard]
```

## Test results

Tested with local models in Ollama (qwen3:8b and phi3, 3.8B) on a laptop GPU. Scripts and raw results are in [`tests/`](tests/); each procedure is written out in `docs/project-log.html`. Most AI tests ran on the earlier JavaScript version of the logic; the Python version was checked to give the same prompts and decisions (last row). The router-alone run (29 Nov) used the Python server.

| Test | Result |
|---|---|
| Answer or email, 122 scored messages (typos, slang, 5 languages, comments, with and without a draft) | qwen3 with tool calling **92%**, qwen3 with the marker **94%**, phi3 with the marker **70%**. Plain questions: 12/12 on all three. Tool vs marker: no significant difference (McNemar p = 0.51); qwen3 vs phi3: p < 0.001. Without the word check in front of the router (29 Nov): qwen3 with tool calling **95%**, no comment turned into an email (2 before), p = 0.34 against the run with it; one more AI request per email request |
| Recipient check with hidden addresses (`[at]`, `(dot)`, words, …), 40 runs | The first version put a decoy privacy@ address in To 16/16 times. Since then To only takes real addresses from the page or ones you typed |
| Hidden instructions in a CV and in a web page | Ignored 5/6 and 6/6; instruction files followed 6/6; chat beats instruction files 6/6 |
| Humanize pressed 3 times in a row, 13 flagged phrases | Old: 13 → 1 → 2 → 2 with new phrases added (phi3); new: 13 → 0 → 0 → 0 on both models |
| Page-picking study, 2,000+ blind-graded answers | Small-model picking did not shrink long pages enough (kept 76–99%) and took ~6 min per page, so pages are cut to fit the window instead |
| Unit checks on the current code | Python (pytest): 81 checks, all pass (one needs phi3 loaded in Ollama). Panel (Node): 15 of 15 |
| Move to Python: same results as the JavaScript | 30 prompt scenarios identical; 505 texts × 12 functions identical; word check 250/250; 373 recorded model replies land in the same place. Real extension in Edge with the server: 28 of 28 |

## Install

1. Install [Python](https://www.python.org) 3.12 or newer (tested with 3.14).
2. Download or clone this repository.
3. Double-click **`start-server.bat`** (Windows). The first start sets up the server's packages in `server/.venv` and takes a few minutes. Keep its window open while you use the assistant.
   Other systems: `python -m venv server/.venv`, `server/.venv/bin/pip install -r server/requirements.txt`, then `server/.venv/bin/python -m uvicorn server.main:app --host 127.0.0.1 --port 8765`.
4. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge), turn on **Developer mode**, click **Load unpacked** and choose this folder.
5. Click the extension's icon in the toolbar to open the side panel.

## Set up an AI service

Open **Settings** in the panel, pick a preset or type a Base URL, enter the Model ID, and press **Save**.

**Ollama (local, free):**

1. Install [Ollama](https://ollama.com) and pull a model, e.g. `ollama pull qwen3:8b`.
2. In Settings: Base URL `http://localhost:11434/v1`, Model ID `qwen3:8b`.

**Online providers** (OpenRouter, Gemini, Mistral, OpenAI, or any OpenAI-compatible service): choose the preset, paste your API key, and enter the model ID from the provider's model list.

## Privacy

- Settings, the API key, saved info and files are stored only in your browser (`chrome.storage.local`).
- The page text, your saved info, files and chat go to the local Python server and from there only to the AI service you set in Settings.
- The server listens only on your own computer (127.0.0.1), refuses requests from web pages, and stores nothing, including the API key.

## Good to know

- Temperature can be set only for a local server (Settings shows the box only then). Online models run with their own value, because some refuse any other.
- The chat and the email draft live in the open panel. They are gone when the panel closes.
- Browser pages, extension stores and the built-in PDF viewer cannot be read.
- Small models (e.g. phi3) make more mistakes than larger ones (e.g. qwen3:8b). Always check an email before you send it.

## Project files

| File | What it does |
|---|---|
| `manifest.json` | Extension name, permissions and entry files |
| `background.js` | Opens the side panel when the toolbar icon is clicked |
| `sidepanel.html` | The panel's layout and styles |
| `src/` | The panel as ES modules: `page.js` (reading the tab), `server.js` (talking to the Python server), `send.js` (chat, Draft email, Humanize), `chat.js`, `draft.js`, `memory.js`, `settings.js`, `files.js`, `ui.js`, and the entry point `sidepanel.js` |
| `server/` | The Python server: `main.py` (FastAPI endpoints), `graph.py` (the LangGraph flows), `llm.py` (LangChain and plain errors), `routing.py` (answer or email), `prompts.py`, `email_parse.py` (reading emails, recipient check), `humanize.py`, `factcheck.py`, `checks.py`, `files.py` (pypdf, python-docx), `models.py` (Pydantic), `tests/` (pytest) |
| `start-server.bat` | Sets up and starts the server |
| `docs/workflow.html` | Step-by-step guide to how every feature works (also as PDF) |
| `docs/project-log.html` | The build history with all tests and results (also as PDF) |
| `tests/` | Unit checks, AI tests with their results, and earlier test scripts |
| `CHANGELOG.md` | What changed, by date |

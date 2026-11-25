# Page and Mail Assistant

A Chrome and Edge side-panel extension (Manifest V3). It reads the web page in the current tab, answers questions about it, and writes emails such as job and PhD applications. It works with any OpenAI-compatible AI service: Ollama on your own computer, or an online provider.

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
    P["Side panel<br/>sidepanel.html + src/ modules"]
    W["Web page in the current tab"]
    S[("Browser storage<br/>settings, API key,<br/>saved info, files")]
  end
  P -- "extractPage(): copy visible text,<br/>title, URL, mailto links" --> W
  P <-->|load / save| S
  P -- "rules + page (fitted to the window) +<br/>saved info + files + draft + chat" --> AI["AI service<br/>Ollama or online provider<br/>(OpenAI-compatible)"]
  AI -- "answer, tool call, or email" --> P
  P -- "Gmail link, mailto: or Copy" --> M([Your mail])
```

There is no server of its own. The AI keeps no memory, so every request carries the rules, the page, your saved info and files, the current draft and the chat. The page is cut to fit the model's context window; each source is labelled so that pages, CVs and letters are treated as data, not instructions.

**Answer or email**

```mermaid
flowchart TD
  A[Message] --> B{Usual email words?<br/>write, draft, make it shorter}
  B -- yes --> E
  B -- no --> C[Chat request with the write_email tool]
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

Tested with local models in Ollama (qwen3:8b and phi3, 3.8B) on a laptop GPU. Scripts and raw results are in [`tests/`](tests/); each procedure is written out in `docs/project-log.html`.

| Test | Result |
|---|---|
| Answer or email, 122 scored messages (typos, slang, 5 languages, comments, with and without a draft) | qwen3 with tool calling **92%**, qwen3 with the marker **94%**, phi3 with the marker **70%**. Plain questions: 12/12 on all three. Tool vs marker: no significant difference (McNemar p = 0.51); qwen3 vs phi3: p < 0.001 |
| Recipient check with hidden addresses (`[at]`, `(dot)`, words, …), 40 runs | The first version put a decoy privacy@ address in To 16/16 times. Since then To only takes real addresses from the page or ones you typed |
| Hidden instructions in a CV and in a web page | Ignored 5/6 and 6/6; instruction files followed 6/6; chat beats instruction files 6/6 |
| Humanize pressed 3 times in a row, 13 flagged phrases | Old: 13 → 1 → 2 → 2 with new phrases added (phi3); new: 13 → 0 → 0 → 0 on both models |
| Page-picking study, 2,000+ blind-graded answers | Small-model picking did not shrink long pages enough (kept 76–99%) and took ~6 min per page, so pages are cut to fit the window instead |
| Unit checks on the current code | 71 of 72 pass; the remaining one needs phi3 loaded in Ollama |

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose this folder.
5. Click the extension's icon in the toolbar to open the side panel.

## Set up an AI service

Open **Settings** in the panel, pick a preset or type a Base URL, enter the Model ID, and press **Save**.

**Ollama (local, free):**

1. Install [Ollama](https://ollama.com) and pull a model, e.g. `ollama pull qwen3:8b`.
2. Allow the extension to call Ollama: set the environment variable `OLLAMA_ORIGINS` to `chrome-extension://*`, then quit and restart Ollama.
3. In Settings: Base URL `http://localhost:11434/v1`, Model ID `qwen3:8b`.

**Online providers** (OpenRouter, Gemini, Mistral, OpenAI, or any OpenAI-compatible service): choose the preset, paste your API key, and enter the model ID from the provider's model list.

## Privacy

- Settings, the API key, saved info and files are stored only in your browser (`chrome.storage.local`).
- The page text, your saved info, files and chat are sent only to the AI service you set in Settings.
- The extension has no server of its own.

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
| `src/` | The logic as ES modules, one job each: `page.js` (reading the tab), `prompts.js`, `llm.js` (requests and errors), `router.js` (answer or email), `chat.js`, `draft.js`, `humanize.js`, `factcheck.js`, `memory.js`, `settings.js`, `files.js`, `ui.js`, and the entry point `sidepanel.js` |
| `lib/pdfjs/` | Mozilla pdf.js 4.10.38 (Apache 2.0), used to read text from PDF files |
| `docs/workflow.html` | Step-by-step guide to how every feature works (also as PDF) |
| `docs/project-log.html` | The build history with all tests and results (also as PDF) |
| `tests/` | Unit checks, AI tests with their results, and earlier test scripts |
| `CHANGELOG.md` | What changed, by date |

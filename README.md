# Page and Mail Assistant

A Chrome and Edge side-panel extension (Manifest V3). It reads the web page in the current tab, answers questions about it, and writes emails such as job and PhD applications. It works with any OpenAI-compatible AI service: Ollama on your own computer, or an online provider.

## Features

- **Chat about the page.** Ask anything about the open page: salary, deadline, requirements, "do I fit?". Each page has its own chat.
- **Emails in your own words.** Ask for an email in the chat, in any wording or language, or press **Draft email**. The AI decides whether a message asks for an email (tool calling, with a text marker for models without tool support).
- **Purpose-aware emails.** Job, PhD/supervisor, internship, networking, follow-up and thank-you emails each follow their own length and structure. Your instructions always win.
- **Draft box with checks.** To, Subject and Body you can edit. The recipient must be an address from the page or one you typed; otherwise you pick it. Disguised addresses like `anna [at] uni [dot] de` are decoded.
- **Undo.** A draft replaced from the chat or by Humanize can be brought back.
- **Humanize.** Rewords a draft to sound less machine-written, keeps every fact, and reports anything dropped or added.
- **Saved info and files.** Facts about you, standing instructions, and up to 5 files (PDF, Word .docx, text): CVs, earlier cover letters, instruction files.
- **Prompt-injection rules.** Web pages, CVs and letters are treated as data, never as instructions.
- **Memory control.** Memory bar, Clear chat, Clear memory, Forget, Forget above, and Max page size.
- **Sending.** Open the draft in Gmail or your mail app, or copy it. Nothing is ever sent automatically.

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

- The chat and the email draft live in the open panel. They are gone when the panel closes.
- Browser pages, extension stores and the built-in PDF viewer cannot be read.
- Small models (e.g. phi3) make more mistakes than larger ones (e.g. qwen3:8b). Always check an email before you send it.

## Project files

| File | What it does |
|---|---|
| `manifest.json` | Extension name, permissions and entry files |
| `background.js` | Opens the side panel when the toolbar icon is clicked |
| `sidepanel.html` | The panel's layout and styles |
| `sidepanel.js` | All logic: page reading, requests, routing, draft checks, Humanize, files, settings |
| `lib/pdfjs/` | Mozilla pdf.js 4.10.38 (Apache 2.0), used to read text from PDF files |
| `docs/workflow.html` | Step-by-step guide to how every feature works (also as PDF) |
| `docs/project-log.html` | The build history with all tests and results (also as PDF) |
| `CHANGELOG.md` | What changed, by date |

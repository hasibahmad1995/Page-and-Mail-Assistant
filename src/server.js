// Talking to the Python server on this computer, which holds the AI logic (see server/ in the project folder).
import { SERVER_URL } from "./config.js";
import { state } from "./state.js";
import { applyOllamaContext, ctxWindow } from "./memory.js";

// info: { kind, text, openSettings } from the server, in plain language
export class ServerError extends Error {
  constructor(info) {
    super(info.text);
    this.info = info;
  }
}

const NOT_RUNNING = {
  kind: "server",
  text: "The assistant's local server isn't running. Double-click start-server.bat in the extension's folder, then try again."
};

// Everything a request needs: the server keeps nothing between requests, just as the AI keeps nothing.
// draft: the draft to send instead of the conversation's (Humanize sends the text boxes as they are now)
export function requestContext(convo, draft) {
  const s = state.settings;
  const p = state.page;
  const paid = Boolean(s.paid);
  return {
    // paid mode: the server uses the app's own model, so the user's key is not sent at all
    settings: paid ? { maxPage: s.maxPage, profile: s.profile }
      : { baseUrl: s.baseUrl, apiKey: s.apiKey, model: s.model, temperature: s.temperature, maxPage: s.maxPage, profile: s.profile },
    paid,
    termsVersion: s.paidTerms || "",   // paid mode works only with the current usage terms accepted
    askRounds: (convo.ask && convo.ask.rounds) || 0,   // how often the questions were asked for this email
    ctxWindow: ctxWindow(),
    page: { title: p.title, url: p.url, text: p.text, emails: p.emails },
    messages: convo.messages.map((m) => ({ role: m.role, content: m.content })),
    draft: draft || convo.draft,
    aiDraft: convo.aiBody || "",   // the AI's text in the draft box; the rest the user typed (paid mode: their words)
    files: state.files.map((f) => ({ name: f.name, kind: f.kind, text: f.text }))
  };
}

async function send(path, init) {
  let res;
  try {
    res = await fetch(SERVER_URL + path, init);
  } catch (e) {
    throw new ServerError(NOT_RUNNING);   // nothing answers on the server's address
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ServerError((data && data.error) ||
      { kind: "request", text: "The local server had a problem (" + res.status + "). Its window shows the details." });
  }
  if (data && data.ollamaCtx) applyOllamaContext(data.ollamaCtx);
  return data;
}

export function post(path, body) {
  return send(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

// a file from Saved info, read to text by the server
export function postFile(file) {
  const form = new FormData();
  form.append("file", file, file.name);
  return send("/files/read", { method: "POST", body: form });
}

export async function serverRunning() {
  try { return (await fetch(SERVER_URL + "/health")).ok; } catch (_) { return false; }
}

export function friendlyError(e) {
  if (e instanceof ServerError) return { kind: e.info.kind, text: e.info.text, openSettings: Boolean(e.info.openSettings) };
  return { kind: "request", text: "Something went wrong. Try again.", openSettings: false };
}

export function notRunningNotice() { return NOT_RUNNING; }

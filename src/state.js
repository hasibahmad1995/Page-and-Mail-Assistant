// The panel's shared state, the element lookup, and a new conversation.
import { DEFAULTS } from "./config.js";

export const state = {
  settings: { ...DEFAULTS },
  files: [],             // [{ name, kind: "cv" | "letter", text }], from Saved info
  ollamaCtx: null,       // { model, size }: the context size Ollama really runs the model with
  page: null,            // { key, url, title, text, emails }
  convo: null,           // see newConvo()
  convos: new Map(),     // page key -> convo
  busy: false,
  loadToken: 0
};

export const $ = (id) => document.getElementById(id);

// messages = what the model remembers; shownFrom = index of the first message still shown on screen;
// undo = the draft from before Humanize, while the humanized draft is still the current one
// aiBody = the body the AI last put in the draft box; what the user typed is told apart from it (paid mode)
export function newConvo(draft, aiBody) {
  return { messages: [], shownFrom: 0, draft: draft || { to: "", subject: "", body: "" }, promptTokens: null, usedTokens: null, undo: null,
    ask: null,     // ask: paid mode, { rounds, waiting } while the assistant waits for answers to its questions
    aiBody: aiBody || "" };
}

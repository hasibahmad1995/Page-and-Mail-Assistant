// The memory bar: how full the model's context window is.
import { $, state } from "./state.js";
import { showPageStatus } from "./page.js";
import { isLocal } from "./settings.js";
import { PAID_CTX_WINDOW } from "./config.js";
import { renderFiles } from "./files.js";

/* ---------- memory meter (only when the user gave a context window) ---------- */
export function recordUsage(convo, usage, keptText) {
  if (!usage || typeof usage.promptTokens !== "number") return;
  convo.promptTokens = usage.promptTokens;
  // what the next request will roughly carry: this prompt plus the text we keep from the reply (~4 chars per token)
  convo.usedTokens = usage.promptTokens + Math.ceil((keptText || "").length / 4);
  if (state.convo === convo) { updateMeter(); showPageStatus(); }   // a longer chat leaves less room for the page
}

// Ollama's own figure wins: model pages list the most a model can take (phi3: 131072), but Ollama runs it with
// OLLAMA_CONTEXT_LENGTH or its default (16384 on the test machine), and that is where it starts forgetting.
export function ctxWindow() {
  if (state.settings.paid) return PAID_CTX_WINDOW;   // the app's own model
  const o = state.ollamaCtx;
  if (o && o.model === state.settings.model && isLocal(state.settings.baseUrl)) return o.size;
  return Number(state.settings.ctxWindow) || 0;
}

// The server asks Ollama after each reply (Ollama knows once the model is loaded) and sends the answer along.
export function applyOllamaContext(o) {
  if (!o || state.settings.paid || o.model !== state.settings.model || !isLocal(state.settings.baseUrl)) return;
  state.ollamaCtx = o;
  updateMeter();
  showPageStatus();
  showCtxHint();
  renderFiles();
}

export function showCtxHint() {
  const o = state.ollamaCtx;
  const typed = Number(state.settings.ctxWindow) || 0;
  if (o && o.model === state.settings.model && isLocal(state.settings.baseUrl)) {
    $("ctxHint").textContent = "Ollama runs " + o.model + " with " + o.size.toLocaleString() + " tokens; this is used automatically" +
      (typed && typed !== o.size ? " instead of the number typed above." : ".");
  } else {
    $("ctxHint").textContent = "Fill in to see how full the assistant's memory is. Hosted models: see the provider's model page. " +
      "Ollama: found automatically after the first reply.";
  }
}

export function updateMeter() {
  const el = $("memMeter");
  const win = ctxWindow();
  const c = state.convo;
  el.classList.remove("high");
  if (!win || !c || c.usedTokens == null) { el.textContent = ""; return; }
  const pct = Math.min(100, Math.round((c.usedTokens / win) * 100));
  if (c.promptTokens >= win * 0.95) {
    // the provider (e.g. Ollama) cuts a too-long request to fit, dropping the oldest messages
    el.textContent = "Memory full: the oldest messages may already be forgotten. Press Clear memory.";
    el.classList.add("high");
  } else if (pct >= 75) {
    el.textContent = "Memory " + pct + "% used. Consider Clear memory soon.";
    el.classList.add("high");
  } else {
    el.textContent = "Memory " + pct + "% used";
  }
}

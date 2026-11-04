// The memory bar: how full the model's context window is.
import { $, state } from "./state.js";
import { showPageStatus } from "./page.js";
import { isLocal } from "./llm.js";
import { renderFiles } from "./files.js";

/* ---------- memory meter (only when the user gave a context window) ---------- */
export function recordUsage(convo, usage, keptText) {
  if (!usage || typeof usage.prompt_tokens !== "number") return;
  convo.promptTokens = usage.prompt_tokens;
  // what the next request will roughly carry: this prompt plus the text we keep from the reply (~4 chars per token)
  convo.usedTokens = usage.prompt_tokens + Math.ceil((keptText || "").length / 4);
  if (state.convo === convo) { updateMeter(); showPageStatus(); }   // a longer chat leaves less room for the page
}

// Ollama's own figure wins: model pages list the most a model can take (phi3: 131072), but Ollama runs it with
// OLLAMA_CONTEXT_LENGTH or its default (16384 on the test machine), and that is where it starts forgetting.
export function ctxWindow() {
  const o = state.ollamaCtx;
  if (o && o.model === state.settings.model && isLocal(state.settings.baseUrl)) return o.size;
  return Number(state.settings.ctxWindow) || 0;
}

export async function detectOllamaContext() {
  const { baseUrl, model } = state.settings;
  if (!isLocal(baseUrl) || !model) return;
  try {
    // /api/ps lists the models Ollama has loaded right now, with the context size it gave each
    const res = await fetch(baseUrl.replace(/\/+$/, "").replace(/\/v1$/i, "") + "/api/ps");
    if (!res.ok) return;
    const data = await res.json();
    const full = model.includes(":") ? model : model + ":latest";
    const m = (data.models || []).find((x) => x.name === model || x.name === full || x.model === model || x.model === full);
    if (!m || !(m.context_length > 0) || model !== state.settings.model) return;
    state.ollamaCtx = { model, size: m.context_length };
    updateMeter();
    showPageStatus();
    showCtxHint();
    renderFiles();
  } catch (_) { /* another local server, or an older Ollama: the typed value is used */ }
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

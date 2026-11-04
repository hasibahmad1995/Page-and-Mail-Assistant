// Talking to the model: the request, the temperature, and plain-language errors.
import { REQUEST_TIMEOUT_MS } from "./config.js";
import { state } from "./state.js";
import { detectOllamaContext } from "./memory.js";

/* ---------- errors: one plain-language notice, cleared once the cause is fixed ---------- */
export class ApiError extends Error {
  constructor(status, body) {
    super("HTTP " + status);
    this.status = status;
    this.body = body;
  }
}

export function codedError(code) { const e = new Error(code); e.code = code; return e; }

export function isLocal(url) { return /\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|\/|$)/i.test(url || ""); }

// The temperature the user typed, as a number, or null. It is sent only to a local server: there the format is known
// (Ollama took 0, 0.5, 2, 5 and -1 in a test, and refused text), while hosted models may refuse any value.
function sentTemperature(settings) {
  const raw = String((settings && settings.temperature) ?? "").trim();
  if (!raw || !isLocal(settings.baseUrl)) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

// the JSON body of one chat request; no temperature unless sentTemperature() gives one
function requestBody(settings, messages, tools) {
  const body = { model: settings.model, messages };
  const t = sentTemperature(settings);
  if (t !== null) body.temperature = t;
  if (tools) body.tools = tools;
  return body;
}

// kind "setup": provider settings or connection; "request": a single call failed; "page": no page loaded
export function friendlyError(e) {
  const local = isLocal(state.settings.baseUrl);
  const body = (e && e.body) || "";
  const modelMsg = "The model \"" + state.settings.model + "\" wasn't found. Check the Model ID in Settings" +
    (local ? " (run ollama list in a terminal to see installed models)." : "; copy the exact ID from your provider's model list.");
  const setup = (text) => ({ kind: "setup", text, openSettings: true });
  const request = (text) => ({ kind: "request", text, openSettings: false });

  if (e && e.code === "no_settings") return setup("Set up your AI provider first: fill in Base URL and Model ID in Settings, then press Save.");
  if (e && e.code === "not_json") return setup("The Base URL doesn't lead to an AI service. Check it in Settings; it usually ends in /v1.");
  if (e && e.code === "empty") return request("The model sent back an empty answer. Try again, or pick another model in Settings.");
  if (e && e.name === "AbortError") {
    return request("The model took more than 3 minutes to answer. Local models can be slow on long pages: try again, or use a faster model.");
  }
  if (e instanceof ApiError) {
    const s = e.status;
    if (s === 401) return setup("Your API key wasn't accepted. Paste a valid key in Settings and press Save.");
    if (s === 402) return setup("Your provider account is out of credit. Add credit with your provider, or switch provider in Settings.");
    if (s === 403) {
      return local
        ? request("Ollama is blocking this extension. Set the Windows environment variable OLLAMA_ORIGINS to chrome-extension://* and then quit and restart Ollama.")
        : setup("The provider refused access. Check that your API key is valid and allowed to use this model.");
    }
    if (s === 404) return setup(/model/i.test(body) ? modelMsg : "The Base URL looks wrong. Check it in Settings; it usually ends in /v1.");
    if (s === 408 || s === 504) return request("The provider took too long to answer. Try again in a moment.");
    if (s === 429) return request("The provider is limiting requests right now (too many requests, or your quota is used up). Wait a minute and try again.");
    if (s >= 500) return request("The AI provider is having problems right now. Try again in a minute.");
    if (/context|token|too long|maximum|length/i.test(body)) {
      return request("The page and chat are too long for this model. Use Forget on older answers or press Clear memory, then try again, or use a model with a larger context.");
    }
    if (/model/i.test(body)) return setup(modelMsg);
    return request("The provider couldn't handle this request. Check the Model ID in Settings and try again." +
      (sentTemperature(state.settings) !== null ? " If you set a temperature, clear it in Settings." : ""));
  }
  if (e instanceof TypeError) {   // fetch() network failure
    return local
      ? setup("Can't reach Ollama. Make sure Ollama is running (its llama icon is in the system tray) and the Base URL is http://localhost:11434/v1.")
      : setup("Can't reach the AI provider. Check your internet connection and the Base URL in Settings.");
  }
  return request("Something went wrong while talking to the AI provider. Check your Settings and try again.");
}

// tools: optional tool definitions; the reply then may hold toolCalls (names of the tools the model called) and no text
export async function callLLM(messages, tools) {
  const { baseUrl, apiKey, model } = state.settings;
  if (!baseUrl || !model) throw codedError("no_settings");
  const url = baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const headers = { "Content-Type": "application/json" };
  if (apiKey) headers["Authorization"] = "Bearer " + apiKey;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(requestBody(state.settings, messages, tools)),
      signal: ctrl.signal
    });
    const raw = await res.text();
    if (!res.ok) throw new ApiError(res.status, raw.slice(0, 1000));
    let data;
    try { data = JSON.parse(raw); } catch (_) { throw codedError("not_json"); }
    const msg = data && data.choices && data.choices[0] && data.choices[0].message;
    const toolCalls = msg && Array.isArray(msg.tool_calls)
      ? msg.tool_calls.map((t) => t && t.function && t.function.name).filter(Boolean) : [];
    const content = msg && typeof msg.content === "string" ? msg.content : "";
    if (!content.trim() && !toolCalls.length) throw codedError("empty");
    detectOllamaContext();   // the model is loaded now, so Ollama can say what context it runs it with
    return { content, toolCalls, usage: data.usage || null };
  } finally {
    clearTimeout(timer);
  }
}

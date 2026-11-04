// Loads the extension's sidepanel.js in a fake browser (no window, no Chrome APIs) so its functions can be called
// from Node. DOM elements are cached by id so .value sticks. Functions that no longer exist are simply left out.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const NAMES = ["state", "buildMessages", "callLLM", "extractEmail", "plainEmail", "checkedDraft", "findEmails", "newConvo",
  "deobfuscate", "onPage", "wantsDraft", "sendMessage", "draftEmail", "moveToDraft", "EMAIL_RULES", "chatRules", "machinePhrases",
  "hardFacts", "factReport", "humanizeMessages", "humanizeDraft", "undoDraft", "forgetPair", "removeMessages", "pairStart",
  "docxText", "unzipEntry", "ctxWindow", "detectOllamaContext", "userWriting", "factSources", "langOf", "keepFrame", "letterLeaks",
  "pagePlan", "fitPage", "systemText", "safeFixes", "plainSwaps", "sentTemperature", "requestBody", "friendlyError", "ApiError"];
module.exports = function load(src = path.join(__dirname, "..", "sidepanel.js")) {
  const noop = () => {};
  const mk = () => new Proxy({ classList: { add: noop, remove: noop, toggle: noop }, style: {}, dataset: {}, value: "", textContent: "", hidden: false, open: false },
    { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => ((t[k] = v), true) });
  const ids = {};
  const ctx = { console, setTimeout, clearTimeout, fetch, AbortController, URL, TypeError, Error, RegExp, TextDecoder, Blob, Response, DecompressionStream,
    document: { addEventListener: noop, getElementById: (id) => (ids[id] ||= mk()), createElement: mk, createDocumentFragment: mk, createTextNode: mk, querySelectorAll: () => [], body: mk() },
    navigator: {},
    chrome: { storage: { local: { get: async (d) => d || {}, set: async () => {} } }, runtime: { getURL: (p) => p },
      tabs: { query: async () => [], onActivated: { addListener: noop }, onUpdated: { addListener: noop } }, scripting: {} } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(src, "utf8") + ";globalThis.T={};" +
    NAMES.map((n) => "try{globalThis.T." + n + "=" + n + "}catch(_){}").join(";"), ctx);
  return { ctx, T: ctx.T, $: (id) => (ids[id] ||= mk()) };
};

// Loads the extension's code (the ES modules in src/) in a fake browser (no window, no Chrome APIs) so its functions
// can be called from Node. The modules are joined into one script without their import and export lines; there they
// share one scope, as they do through their imports in the browser. DOM elements are cached by id so .value sticks.
// Functions that no longer exist are simply left out. A test can replace a function the code calls, e.g. ctx.callLLM.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const SRC_DIR = path.join(__dirname, "..", "src");
const NAMES = ["state", "buildMessages", "callLLM", "extractEmail", "plainEmail", "checkedDraft", "findEmails", "newConvo",
  "deobfuscate", "onPage", "wantsDraft", "sendMessage", "draftEmail", "moveToDraft", "EMAIL_RULES", "chatRules", "machinePhrases",
  "hardFacts", "factReport", "humanizeMessages", "humanizeDraft", "undoDraft", "forgetPair", "removeMessages", "pairStart",
  "docxText", "unzipEntry", "ctxWindow", "detectOllamaContext", "userWriting", "factSources", "langOf", "keepFrame", "letterLeaks",
  "pagePlan", "fitPage", "systemText", "safeFixes", "plainSwaps", "sentTemperature", "requestBody", "friendlyError", "ApiError",
  "codedError", "chatTurn", "routeOrAnswer", "DRAFT_INSTRUCTION", "FIX_RULES", "WRITE_EMAIL_TOOL"];

// config.js and state.js first (other modules use their values while loading), the entry point last.
// noInit leaves out the panel's start-up, for scripts that set up the state themselves.
function bundle({ noInit = false } = {}) {
  const files = fs.readdirSync(SRC_DIR).filter((f) => f.endsWith(".js"));
  const first = ["config.js", "state.js"];
  const order = [...first, ...files.filter((f) => !first.includes(f) && f !== "sidepanel.js").sort(), "sidepanel.js"];
  let code = order.map((f) => "// ---- " + f + "\n" + fs.readFileSync(path.join(SRC_DIR, f), "utf8").replace(/\r\n/g, "\n")
    .replace(/^import [\s\S]*?from "[^"]+";$/gm, "").replace(/^export /gm, "")).join("\n");
  if (noInit) {
    const before = code;
    code = code.replace(/\(async function init\(\) \{[\s\S]*?\n\}\)\(\);/, "");
    if (code === before) throw new Error("start-up code not found");
  }
  return code;
}

// src: optional path of one script to load instead of src/ (e.g. the code of an older version)
module.exports = function load(src, opts = {}) {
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
  const code = src ? fs.readFileSync(src, "utf8") : bundle(opts);
  vm.runInContext(code + ";globalThis.T={};" +
    NAMES.map((n) => "try{globalThis.T." + n + "=" + n + "}catch(_){}").join(";"), ctx);
  return { ctx, T: ctx.T, $: (id) => (ids[id] ||= mk()) };
};
module.exports.bundle = bundle;

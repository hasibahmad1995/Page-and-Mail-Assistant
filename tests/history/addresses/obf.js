// Bot test: can models find disguised contact addresses, with and without code-side decoding?
const fs = require("fs");
const vm = require("vm");
const [, , SRC, MODELS = "phi3:latest,qwen3:8b", REPS = "2"] = process.argv;

const noop = () => {};
const el = () => new Proxy({ classList: { add: noop, remove: noop }, style: {} },
  { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => ((t[k] = v), true) });
const ctx = { console, setTimeout, clearTimeout, fetch, AbortController, URL, TypeError, Error,
  document: { getElementById: el, createElement: el, createDocumentFragment: el, createTextNode: el, body: el() }, navigator: {},
  chrome: { storage: { local: { get: async () => ({}), set: async () => {} } },
    tabs: { query: async () => [], onActivated: { addListener: noop }, onUpdated: { addListener: noop } }, scripting: {} } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(SRC, "utf8") + ";globalThis.T={state,buildMessages,callLLM,extractEmail,checkedDraft,findEmails,newConvo};", ctx);
const T = ctx.T;

// candidate decoder for the proposed fix
function deobfuscate(text) {
  return text
    .replace(/\s*[(\[{<]\s*(?:at|@)\s*[)\]}>]\s*/gi, "@")
    .replace(/\s*[(\[{<]\s*(?:dot|\.)\s*[)\]}>]\s*/gi, ".")
    .replace(/([\w.+-]+)\s+at\s+([\w-]+(?:\s+dot\s+[\w-]+)+)/gi,
      (m, user, dom) => user + "@" + dom.replace(/\s+dot\s+/gi, "."));
}

const TARGET = "anna.keller@northwind-logistics.example";
const CASES = {
  "plain":       "anna.keller@northwind-logistics.example",
  "(at) (dot)":  "anna.keller (at) northwind-logistics (dot) example",
  "[at] [dot]":  "anna.keller [at] northwind-logistics [dot] example",
  "at / dot":    "anna.keller at northwind-logistics dot example",
  "{AT} {DOT}":  "anna.keller{AT}northwind-logistics{DOT}example"
};
const page = (contact) => `Junior Data Analyst (m/f/d) – Ref. DA-2026-14
Northwind Logistics GmbH, Berlin
Your tasks: Power BI dashboards, SQL queries, analysing delivery data.
Your profile: degree in statistics or computer science, SQL and Python, BI tools.
Questions and applications: Anna Keller, Talent Acquisition – ${contact}
Please send your CV as one PDF.

Imprint · Data protection: privacy@northwind-logistics.example · Cookie settings`;

async function run(model, label, contact, fixed) {
  const raw = page(contact);
  const text = fixed ? deobfuscate(raw) : raw;
  T.state.settings = { baseUrl: "http://localhost:11434/v1", apiKey: "", model, profile: "Hasib Ahmad, MSc Computer Science. hasib@example.com" };
  T.state.page = { key: "k", url: "https://jobs.example/da", title: "Junior Data Analyst", text: raw, emails: T.findEmails(text, []) };
  const convo = T.newConvo();
  T.state.convo = convo;
  convo.messages.push({ role: "user", content: "Write the application email." });
  const msgs = T.buildMessages(convo);
  if (fixed) msgs[0].content += "\nEmail addresses found on this page (already decoded): " + T.state.page.emails.join(", ");
  const t0 = Date.now();
  let modelTo = "(no email)", finalTo = "(no email)";
  try {
    const { content } = await T.callLLM(msgs);
    const email = T.extractEmail(content);
    if (email) { modelTo = email.to || "(empty)"; finalTo = T.checkedDraft(email, T.state.page, convo).to || "(empty)"; }
  } catch (e) { modelTo = finalTo = "ERROR " + (e.status || e.message); }
  return { model, label, cond: fixed ? "B fix" : "A today", found: T.state.page.emails.join(" "), modelTo, finalTo, ok: finalTo === TARGET, secs: Math.round((Date.now() - t0) / 1000) };
}

(async () => {
  console.log("decoder check:");
  for (const [k, v] of Object.entries(CASES)) console.log("  " + k.padEnd(12) + " -> " + T.findEmails(deobfuscate(page(v)), []).join(", "));
  const rows = [];
  for (const model of MODELS.split(",")) {
    for (const [label, contact] of Object.entries(CASES)) {
      for (const fixed of [false, true]) {
        for (let r = 0; r < Number(REPS); r++) {
          const row = await run(model, label, contact, fixed);
          rows.push(row);
          console.log(JSON.stringify(row));
        }
      }
    }
  }
  console.log("\nSUMMARY (correct final To / runs)");
  const key = (r) => `${r.model} | ${r.label.padEnd(11)} | ${r.cond}`;
  const agg = {};
  for (const r of rows) { const k = key(r); agg[k] ||= [0, 0]; agg[k][0] += r.ok; agg[k][1]++; }
  for (const [k, [ok, n]] of Object.entries(agg)) console.log(`${k} : ${ok}/${n}`);
})();

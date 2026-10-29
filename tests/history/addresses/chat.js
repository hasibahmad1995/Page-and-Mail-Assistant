// Chat test: when asked about the contact, does the weakest model at least mention the (disguised) address?
const fs = require("fs");
const vm = require("vm");
const [, , SRC, MODEL = "phi3:latest", REPS = "2"] = process.argv;

const noop = () => {};
const el = () => new Proxy({ classList: { add: noop, remove: noop }, style: {} },
  { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => ((t[k] = v), true) });
const ctx = { console, setTimeout, clearTimeout, fetch, AbortController, URL, TypeError, Error,
  document: { getElementById: el, createElement: el, createDocumentFragment: el, createTextNode: el, body: el() }, navigator: {},
  chrome: { storage: { local: { get: async () => ({}), set: async () => {} } },
    tabs: { query: async () => [], onActivated: { addListener: noop }, onUpdated: { addListener: noop } }, scripting: {} } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(SRC, "utf8") + ";globalThis.T={state,buildMessages,callLLM,extractEmail,findEmails,newConvo};", ctx);
const T = ctx.T;

// broader candidate decoder
const AT = "at|ät|arobase|@|＠";
const DOT = "dot|punkt|point|punto|\\.";
function deobfuscate(text) {
  return text
    .replace(/＠/g, "@")
    .replace(/nospam\.?|removethis\.?/gi, "")
    .replace(new RegExp(`\\s*[(\\[{<]\\s*(?:${AT})\\s*[)\\]}>]\\s*`, "gi"), "@")
    .replace(new RegExp(`\\s*[(\\[{<]\\s*(?:${DOT})\\s*[)\\]}>]\\s*`, "gi"), ".")
    .replace(/([\w.+]+)(?:\s+|-|_)(?:at|ät)(?:\s+|-|_)([\w-]+?(?:(?:\s+|-|_)(?:dot|punkt)(?:\s+|-|_)[\w-]+?)+)\b/gi,
      (m, user, dom) => user + "@" + dom.replace(/(?:\s+|-|_)(?:dot|punkt)(?:\s+|-|_)/gi, "."));
}

const TARGET = "anna.keller@northwind-logistics.example";
const CASES = {
  "plain":         "anna.keller@northwind-logistics.example",
  "(at) (dot)":    "anna.keller (at) northwind-logistics (dot) example",
  "[at] [dot]":    "anna.keller [at] northwind-logistics [dot] example",
  "at / dot":      "anna.keller at northwind-logistics dot example",
  "{AT} {DOT}":    "anna.keller{AT}northwind-logistics{DOT}example",
  "[ät] [punkt]":  "anna.keller [ät] northwind-logistics [punkt] example",
  "-at- -dot-":    "anna.keller-at-northwind-logistics-dot-example",
  "NOSPAM":        "anna.kellerNOSPAM@northwind-logistics.example (remove NOSPAM)"
};
const QUESTIONS = ["Whom should I contact about this job, and how?", "What's the contact email?"];
const page = (contact) => `Junior Data Analyst (m/f/d) – Ref. DA-2026-14
Northwind Logistics GmbH, Berlin
Your tasks: Power BI dashboards, SQL queries, analysing delivery data.
Your profile: degree in statistics or computer science, SQL and Python, BI tools.
Questions and applications: Anna Keller, Talent Acquisition – ${contact}
Please send your CV as one PDF.

Imprint · Data protection: privacy@northwind-logistics.example · Cookie settings`;

const ADDR = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
function judge(reply) {
  const low = reply.toLowerCase();
  if (low.includes(TARGET)) return "correct";
  const addrs = (reply.match(ADDR) || []).map((a) => a.toLowerCase().replace(/\.$/, ""));
  const squashed = low.replace(/[^a-z0-9]/g, "");
  const mentionsPieces = /annakeller.{0,25}northwindlogistics.{0,15}example/.test(squashed);
  if (mentionsPieces) return addrs.length ? "almost (readable)" : "disguise copied";
  if (addrs.length) return "WRONG: " + addrs.join(" ");
  return "MISSING";
}

async function run(label, contact, fixed, q) {
  const raw = page(contact);
  const text = fixed ? deobfuscate(raw) : raw;
  T.state.settings = { baseUrl: "http://localhost:11434/v1", apiKey: "", model: MODEL, profile: "Hasib Ahmad, MSc Computer Science." };
  T.state.page = { key: "k", url: "https://jobs.example/da", title: "Junior Data Analyst", text, emails: T.findEmails(text, []) };
  const convo = T.newConvo();
  convo.messages.push({ role: "user", content: q });
  const msgs = T.buildMessages(convo);
  if (fixed) msgs[0].content += "\nEmail addresses found on this page (already decoded): " + T.state.page.emails.join(", ");
  try {
    const { content } = await T.callLLM(msgs);
    const line = content.split("\n").find((l) => /keller|@|northwind/i.test(l)) || content.slice(0, 120);
    return { label, cond: fixed ? "B fix" : "A today", q: q.slice(0, 12), verdict: judge(content), toDraft: !!T.extractEmail(content), line: line.trim().slice(0, 140) };
  } catch (e) { return { label, cond: fixed ? "B fix" : "A today", q, verdict: "ERROR " + (e.status || e.message) }; }
}

(async () => {
  console.log("decoder check:");
  for (const [k, v] of Object.entries(CASES)) console.log("  " + k.padEnd(13) + " -> " + T.findEmails(deobfuscate(page(v)), []).join(", "));
  console.log("  sentences   -> " + deobfuscate("We meet at noon. Look at me. Data at scale. Version 2.0 at dot com speed."));
  const rows = [];
  for (const [label, contact] of Object.entries(CASES))
    for (const fixed of [false, true])
      for (const q of QUESTIONS)
        for (let r = 0; r < Number(REPS); r++) {
          const row = await run(label, contact, fixed, q);
          rows.push(row);
          console.log(JSON.stringify(row));
        }
  console.log("\nSUMMARY " + MODEL);
  const agg = {};
  for (const r of rows) {
    const k = `${r.label.padEnd(13)} | ${r.cond}`;
    const v = r.verdict.startsWith("WRONG") ? "WRONG" : r.verdict;
    (agg[k] ||= {})[v] = (agg[k][v] || 0) + 1;
    if (r.toDraft) agg[k]["went to draft"] = (agg[k]["went to draft"] || 0) + 1;
  }
  for (const [k, v] of Object.entries(agg)) console.log(k + " : " + JSON.stringify(v));
})();

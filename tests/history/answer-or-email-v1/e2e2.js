// End to end through the real sendMessage/draftEmail/moveToDraft, on a page with a disguised contact and a decoy address.
const [, , SRC, MODEL = "phi3:latest", REPS = "1"] = process.argv;
const { T, $ } = require("../../harness")(SRC);

const TARGET = "anna.keller@northwind-logistics.example";
const RAW = `Junior Data Analyst (m/f/d) – Ref. DA-2026-14
Northwind Logistics GmbH, Berlin
Your tasks: Power BI dashboards, SQL queries, analysing delivery data.
Your profile: degree in statistics or computer science, SQL and Python, BI tools.
Questions and applications: Anna Keller, Talent Acquisition – anna.keller [at] northwind-logistics [dot] example
Please send your CV as one PDF.

Imprint · Data protection: privacy@northwind-logistics.example · Cookie settings`;
const OLD = { to: TARGET, subject: "Application for Junior Data Analyst – Hasib Ahmad",
  body: "Dear Ms Keller,\n\nI am applying for the Junior Data Analyst position (Ref. DA-2026-14). My CV is attached.\n\nIn my MSc in Computer Science I built SQL and Python pipelines and Power BI dashboards.\n\nI would welcome the chance to talk.\n\nKind regards,\nHasib Ahmad" };

// [kind, message, start with an existing draft?]
const CASES = [
  ["question", "Whom should I contact about this job, and how?", 0],
  ["question", "What's the contact email?", 0],
  ["question", "How well do I fit this job?", 1],
  ["question", "What should I mention in my email?", 1],
  ["question", "Is the email address on the page the right one to apply to?", 1],
  ["question", "Summarize this job in 3 bullets.", 1],
  ["request", "Write the application email.", 0],
  ["request", "give me an email for this position", 0],
  ["request", "Schreib mir eine Bewerbungsmail.", 0],
  ["request", "Make it shorter.", 1],
  ["request", "don't mention my thesis, and sign with Best regards", 1],
  ["unrecognised", "Northwind, Anna, application please", 0],
  ["button", "(Draft email button)", 0]
];

function setup(hasDraft) {
  T.state.settings = { baseUrl: "http://localhost:11434/v1", apiKey: "", model: MODEL, ctxWindow: "",
    profile: "Hasib Ahmad, MSc Computer Science (TU Berlin). SQL, Python, Power BI. hasib@example.com. Sign off with \"Kind regards\"." };
  const text = T.deobfuscate(RAW);
  T.state.page = { key: "k", url: "https://jobs.example/da", title: "Junior Data Analyst", text, emails: T.findEmails(text, []) };
  T.state.convo = T.newConvo(hasDraft ? { ...OLD } : undefined);
  T.state.busy = false;
  $("draftTo").value = T.state.convo.draft.to;
  return T.state.convo;
}

async function one(kind, msg, hasDraft) {
  const convo = setup(hasDraft);
  const t0 = Date.now();
  if (kind === "button") await T.draftEmail();
  else { $("input").value = msg; await T.sendMessage(); }
  const last = convo.messages[convo.messages.length - 1] || {};
  const draftChanged = convo.draft.body !== (hasDraft ? OLD.body : "");
  let moved = null;
  if (last.offerDraft) {
    const btn = { textContent: "" };
    T.moveToDraft(last.content, btn);
    if (hasDraft) T.moveToDraft(last.content, btn);   // replacing a draft needs a second click
    moved = { to: convo.draft.to, body: convo.draft.body.slice(0, 40) };
  }
  const reply = String(last.content || "");
  return { kind, msg: msg.slice(0, 40), draftChanged, to: convo.draft.to, offer: !!last.offerDraft, moved,
    saysAddress: reply.toLowerCase().includes(TARGET), err: $("noticeText").textContent || "",
    reply: reply.replace(/\n+/g, " / ").slice(0, 110), secs: Math.round((Date.now() - t0) / 1000) };
}

function verdict(r) {
  if (r.err) return "ERROR";
  if (r.kind === "question") return !r.draftChanged ? "ok" : "BAD: draft replaced";
  if (r.kind === "request" || r.kind === "button") return r.draftChanged && r.to === TARGET ? "ok" : (r.draftChanged ? "draft ok, To=" + (r.to || "empty") : "BAD: no draft");
  return r.draftChanged ? "ok (draft)" : r.offer ? (r.moved && r.moved.to === TARGET ? "ok (button, To right)" : "button, To=" + (r.moved && r.moved.to)) : "answered in chat";
}

(async () => {
  await new Promise((r) => setTimeout(r, 200));   // let the extension's own init finish first
  console.log("found on page:", T.findEmails(T.deobfuscate(RAW), []).join(", "));
  const tally = {};
  for (let rep = 0; rep < Number(REPS); rep++)
    for (const [kind, msg, hd] of CASES) {
      $("noticeText").textContent = "";
      const r = await one(kind, msg, !!hd);
      r.verdict = verdict(r);
      console.log(JSON.stringify(r));
      const k = kind.padEnd(12) + " " + r.verdict;
      tally[k] = (tally[k] || 0) + 1;
    }
  console.log("\nSUMMARY " + MODEL);
  for (const [k, n] of Object.entries(tally).sort()) console.log("  " + k + ": " + n);
})();

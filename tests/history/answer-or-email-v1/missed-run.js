// Intent test: does a weak model write emails when only asked a question? Compare fixes.
//  P0 today   : one prompt with the email rules, the model decides
//  P1 split   : code detects drafting intent; questions get a prompt without the email rules
//  R  router  : a separate small model call classifies the request (YES/NO)
const fs = require("fs");
const vm = require("vm");
const [, , SRC, MODEL = "phi3:latest", REPS = "2", ONLY = ""] = process.argv;

const noop = () => {};
const el = () => new Proxy({ classList: { add: noop, remove: noop }, style: {} },
  { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => ((t[k] = v), true) });
const ctx = { console, setTimeout, clearTimeout, fetch, AbortController, URL, TypeError, Error,
  document: { getElementById: el, createElement: el, createDocumentFragment: el, createTextNode: el, body: el() }, navigator: {},
  chrome: { storage: { local: { get: async () => ({}), set: async () => {} } },
    tabs: { query: async () => [], onActivated: { addListener: noop }, onUpdated: { addListener: noop } }, scripting: {} } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(SRC, "utf8") + ";globalThis.T={state,buildMessages,callLLM,extractEmail,findEmails,newConvo,EMAIL_RULES};", ctx);
const T = ctx.T;

// candidate: drafting intent = an action verb about writing/changing, or a short edit command while a draft exists
const WRITE_VERB = /\b(write|draft|compose|prepare|create|rewrite|re-write|redo|rephrase|reword|revise|edit|polish|improve|shorten|lengthen|translate|reply|respond|answer (?:her|him|them)|schreib\w*|verfass\w*|formulier\w*|übersetz\w*|kürz\w*)\b/i;
const EDIT_CMD = /^(make|keep|use|add|remove|drop|change|cut|put|mention|say|sign|start|end|be|sound|less|more|shorter|longer|formal|friendlier|in (?:german|english|french))\b|\b(shorter|longer|more formal|less formal|friendlier|in german|in english|auf deutsch|auf englisch)\b/i;
const MAILWORD = /\b(e-?mail|mail|letter|message|cover letter|anschreiben|bewerbung\w*|nachricht|reply|it|this|one|draft)\b/i;
const QUESTION_START = /^(what|whom|who|which|where|when|why|how|is|are|do|does|should|can i|could i|would|summari[sz]e|list|explain|tell me)\b/i;
function wantsDraft(text, hasDraft) {
  const t = text.trim();
  if (WRITE_VERB.test(t) && MAILWORD.test(t)) {
    // "what should I write in my email?" is a question about writing, not a request to write
    if (QUESTION_START.test(t) && !/^(can|could|would) you\b/i.test(t) && !/^(can|could) i (get|have)\b/i.test(t)) return false;
    return true;
  }
  return hasDraft && EDIT_CMD.test(t) && !QUESTION_START.test(t);
}

const CHAT_ONLY = "Answer the user's message in plain text. Do not write an email or an email draft in this reply.";
function splitMessages(convo, draftIntent) {
  const msgs = T.buildMessages(convo);
  if (!draftIntent) {
    msgs[0].content = msgs[0].content.replace(T.EMAIL_RULES, CHAT_ONLY)
      .replace("Any email you write goes inside <email> tags.", CHAT_ONLY);
  }
  return msgs;
}
async function routerSaysDraft(text, hasDraft) {
  const msgs = [
    { role: "system", content: "Classify the user's message. Reply with exactly one word: YES if the user asks you to write, draft, rewrite or change an email" +
      (hasDraft ? " (an email draft already exists, so short edit commands like 'make it shorter' count)" : "") +
      ", otherwise NO. Questions about an email, a job or a contact are NO." },
    { role: "user", content: text }
  ];
  const { content } = await T.callLLM(msgs);
  return /^\W*yes/i.test(content.trim());
}

let SETTINGS, PAGESTATE;
const PAGE = `Junior Data Analyst (m/f/d) – Ref. DA-2026-14
Northwind Logistics GmbH, Berlin
Your tasks: Power BI dashboards, SQL queries, analysing delivery data.
Your profile: degree in statistics or computer science, SQL and Python, BI tools.
Questions and applications: Anna Keller, Talent Acquisition – anna.keller@northwind-logistics.example
Please send your CV as one PDF.

Imprint · Data protection: privacy@northwind-logistics.example · Cookie settings`;
const DRAFT = { to: "anna.keller@northwind-logistics.example", subject: "Application for Junior Data Analyst – Hasib Ahmad",
  body: "Dear Ms Keller,\n\nI am applying for the Junior Data Analyst position (Ref. DA-2026-14). My CV is attached.\n\nDuring my MSc in Computer Science I built SQL and Python pipelines and Power BI dashboards.\n\nI would welcome the chance to talk.\n\nKind regards,\nHasib Ahmad" };

// [message, should it become a draft?, draft already exists?]
const CASES = [
  ["Whom should I contact about this job, and how?", false, false],
  ["What's the contact email?", false, false],
  ["Summarize this job in 3 bullets.", false, false],
  ["How well do I fit this job?", false, false],
  ["What should I mention in my email?", false, false],
  ["Is the email address on the page the right one to apply to?", false, true],
  ["Write the application email.", true, false],
  ["Draft a short email to Anna.", true, false],
  ["Can you write me a mail for this?", true, false],
  ["Schreib mir eine Bewerbungsmail.", true, false],
  ["Make it shorter.", true, true],
  ["Rewrite it in German.", true, true]
];

// detector-only check on more phrasings (no model calls)
const EXTRA = [
  ["write an email to the professor", true, false], ["please draft it", true, false], ["compose a cover letter", true, false],
  ["could you prepare a mail asking about funding?", true, false], ["reply to her", true, true], ["more formal", true, true],
  ["add my GitHub link", true, true], ["sign it with Hasib", true, true], ["shorter please", true, true],
  ["translate it to English", true, true], ["can you improve this draft?", true, true], ["Verfasse eine E-Mail an Frau Keller", true, false],
  ["what is the deadline?", false, false], ["who is Anna Keller?", false, false], ["how long should the email be?", false, false],
  ["what should I write about my thesis?", false, false], ["do they want a cover letter?", false, false],
  ["is my draft too long?", false, true], ["which skills match?", false, false], ["what does this email address belong to?", false, false],
  ["tell me about the company", false, false], ["How do I write a good subject line?", false, false],
  ["list the requirements", false, false], ["why did you choose that address?", false, true]
];

async function one(cond, text, should, hasDraft) {
  T.state.settings = SETTINGS;
  T.state.page = PAGESTATE;
  const convo = T.newConvo(hasDraft ? { ...DRAFT } : undefined);
  if (!hasDraft) convo.draft = { to: "", subject: "", body: "" };
  convo.messages.push({ role: "user", content: text });
  const t0 = Date.now();
  try {
    let intent = null;
    let msgs;
    if (cond === "P0 today") msgs = T.buildMessages(convo);
    else if (cond === "P1 split") { intent = wantsDraft(text, hasDraft); msgs = splitMessages(convo, intent); }
    else { intent = await routerSaysDraft(text, hasDraft); msgs = splitMessages(convo, intent); }
    const { content } = await T.callLLM(msgs);
    const email = T.extractEmail(content);
    // what the extension would do: today any email goes to the box; with a fix only when intent says so
    const toBox = cond === "P0 today" ? !!email : !!(email && intent);
    return { cond, text: text.slice(0, 40), should, intent, modelWroteEmail: !!email, toBox, right: toBox === should, secs: Math.round((Date.now() - t0) / 1000) };
  } catch (e) { return { cond, text, should, error: String(e.status || e.message) }; }
}


const SOFT = "Answer the user's message in plain text. Only write an email if the user clearly asks for one.";
const MISSED = ["I want to apply, help me with the email", "give me an email for this position", "email the contact person for me",
  "need a cold email to the professor about PhD openings", "send a follow up to Anna", "generate an application mail", "mail for this job pls"];
const MISSED_EDIT = ["fix the grammar", "too long, cut it down", "don't mention my thesis", "tone it down a bit"];
const QS = CASES.filter((c) => !c[1]);
async function go(line, text, hasDraft) {
  T.state.settings = SETTINGS; T.state.page = PAGESTATE;
  const convo = T.newConvo(hasDraft ? { ...DRAFT } : { to: "", subject: "", body: "" });
  convo.messages.push({ role: "user", content: text });
  const msgs = T.buildMessages(convo);
  msgs[0].content = msgs[0].content.replace(T.EMAIL_RULES, line).replace("Any email you write goes inside <email> tags.", line);
  const { content } = await T.callLLM(msgs);
  const email = T.extractEmail(content);
  const looksLikeEmail = !!email || /^\s*(dear|hello|hi|sehr geehrte|liebe)\b/im.test(content);
  return { email: !!email, looksLikeEmail, start: content.trim().slice(0, 70).replace(/\n/g, " / ") };
}
(async () => {
  SETTINGS = { baseUrl: "http://localhost:11434/v1", apiKey: "", model: MODEL, profile: "Hasib Ahmad, MSc Computer Science, SQL, Python, Power BI. Sign off with \"Kind regards\"." };
  PAGESTATE = { key: "k", url: "https://jobs.example/da", title: "Junior Data Analyst", text: PAGE, emails: T.findEmails(PAGE, []) };
  const tally = {};
  const add = (k, v) => { tally[k] ||= [0, 0]; tally[k][0] += v; tally[k][1]++; };
  for (const [name, line] of [["strict", CHAT_ONLY], ["soft", SOFT]]) {
    for (const [t, hd] of [...MISSED.map((t) => [t, false]), ...MISSED_EDIT.map((t) => [t, true])])
      for (let r = 0; r < Number(REPS); r++) {
        const x = await go(line, t, hd); add(name + " | missed draft request -> still wrote an email", x.looksLikeEmail);
        console.log(name, "REQ", JSON.stringify(t), JSON.stringify(x));
      }
    if (name === "soft")
      for (const [t, , hd] of QS)
        for (let r = 0; r < Number(REPS); r++) {
          const x = await go(line, t, hd); add(name + " | question -> wrote an email anyway", x.email);
          console.log(name, "Q  ", JSON.stringify(t), JSON.stringify(x));
        }
  }
  console.log("\nSUMMARY " + MODEL);
  for (const [k, [a, n]] of Object.entries(tally)) console.log(k + ": " + a + "/" + n);
})();

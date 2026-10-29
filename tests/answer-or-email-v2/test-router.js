// Tests the answer-or-email router with real models. The decision code is the extension's own (sidepanel.js):
// wantsDraft (words), routeOrAnswer (tool, or marker), chatTurn, buildMessages, extractEmail, plainEmail.
// usage: node test-router.js <config> [runs]   configs: qwen-tools | qwen-marker | phi3
// Replies are appended to replies-<config>.jsonl; a rerun skips messages already done.
"use strict";
const fs = require("fs");
const path = require("path");
const SRC = fs.readFileSync(path.join(__dirname, "..", "..", "sidepanel.js"), "utf8");
const grab = (n) => { const i = SRC.indexOf("function " + n + "("); if (i < 0) throw new Error("missing " + n); return SRC.slice(i, SRC.indexOf("\n}\n", i) + 2); };
const between = (a, b) => { const i = SRC.indexOf(a); return SRC.slice(i, SRC.indexOf(b, i)); };

const CONFIGS = {
  "qwen-tools": { model: "qwen3:8b", win: 16384, marker: false },
  "qwen-marker": { model: "qwen3:8b", win: 16384, marker: true },   // as if the model had no tool support
  "phi3": { model: "phi3:latest", win: 8192, marker: false }       // tries the tool, gets refused, uses the marker
};
const cfgName = process.argv[2];
const CFG = CONFIGS[cfgName];
if (!CFG) { console.log("config?", Object.keys(CONFIGS).join(" | ")); process.exit(1); }
const RUNS = Number(process.argv[3]) || 1;

const state = { settings: { profile: "", maxPage: "", baseUrl: "http://localhost:11434/v1", model: CFG.model }, page: null, files: [], noTools: new Set() };
if (CFG.marker) state.noTools.add(state.settings.baseUrl + "|" + state.settings.model);
const ctxWindow = () => CFG.win;
const detectOllamaContext = () => {};
let calls = [];

// the extension's request, sent the way the extension sends it; phi3 goes through Ollama's own endpoint so it can run
// with an 8k window (at 16k it does not fit in this laptop's memory). Same messages, same tools.
async function callLLM(messages, tools) {
  const t = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 600000);
  try {
    let content, toolCalls, usage;
    if (CFG.model.startsWith("phi3")) {
      const res = await fetch("http://localhost:11434/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal,
        body: JSON.stringify({ model: CFG.model, messages, stream: false, options: { temperature: 0.5, num_ctx: CFG.win }, ...(tools ? { tools } : {}) })
      });
      const raw = await res.text();
      if (!res.ok) throw new ApiError(res.status, raw.slice(0, 1000));
      const d = JSON.parse(raw);
      content = d.message.content || "";
      toolCalls = (d.message.tool_calls || []).map((x) => x.function && x.function.name).filter(Boolean);
      usage = { prompt_tokens: d.prompt_eval_count };
    } else {
      const res = await fetch(state.settings.baseUrl + "/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal,
        body: JSON.stringify(tools ? { model: CFG.model, messages, temperature: 0.5, tools } : { model: CFG.model, messages, temperature: 0.5 })
      });
      const raw = await res.text();
      if (!res.ok) throw new ApiError(res.status, raw.slice(0, 1000));
      const msg = JSON.parse(raw).choices[0].message;
      content = typeof msg.content === "string" ? msg.content : "";
      toolCalls = (msg.tool_calls || []).map((x) => x.function && x.function.name).filter(Boolean);
      usage = null;
    }
    content = content.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    if (!content && !toolCalls.length) throw codedError("empty");
    calls.push({ ms: Date.now() - t, tools: Boolean(tools) });
    return { content, toolCalls, usage };
  } finally { clearTimeout(timer); }
}

eval(SRC.slice(0, SRC.indexOf("const state = {")).replace(/^"use strict";/, "") + "\n" +
  between("class ApiError", "function isLocal") + "\n" +
  SRC.match(/const GREETING_RE = .*;/)[0] + "\n" +
  between("const WRITE_EMAIL_TOOL", "// a draft that replaces") + "\n" +
  ["filesOf", "fileLabel", "cleanFileText", "userWriting", "fileList", "pagePlan", "fitPage", "buildMessages", "systemText", "extractEmail", "plainEmail"].map(grab).join("\n") +
  "\nglobalThis.T = { chatTurn, extractEmail, plainEmail, wantsDraft }; globalThis.ApiError = ApiError; globalThis.codedError = codedError;");

const PAGE = [
  "Careers at Nordwind Robotics",
  "Junior Software Engineer (Robotics) – Hamburg",
  "We build control software for warehouse robots. You will work on motion planning and testing.",
  "Requirements: degree in computer science or similar, C++ or Rust, ROS 2 is a plus, good English; German is nice to have.",
  "Salary: 52,000–58,000 EUR per year. Hybrid: 2 days per week in the Hamburg office.",
  "Apply by 15 December 2026 with CV and a short cover letter. Contact: Lena Brandt, jobs@nordwind.example"
].join("\n");
const PROFILE = "Name: Sam Okafor\nEmail: sam.okafor@mail.example\nMSc Computer Science, TU Dresden (2026). Thesis: path planning for warehouse robots. Skills: Rust, C++, ROS 2. Languages: English (fluent), German (B1).";
const CV = "Sam Okafor – CV\nSkills: Rust, ROS 2, C++, Python.\nProject: path planning for a warehouse robot (master thesis).\nInternship: 6 months at Elbe Automation (test automation).";
const DRAFT = { to: "jobs@nordwind.example", subject: "Application for Junior Software Engineer (Robotics) – Sam Okafor",
  body: "Dear Ms Brandt,\n\nI am writing to apply for the Junior Software Engineer (Robotics) position in Hamburg. My CV is attached.\n\nIn my master thesis at TU Dresden I built path planning for warehouse robots in Rust and ROS 2, and during a six-month internship at Elbe Automation I wrote test automation.\n\nI would be glad to talk about how I can help your team.\n\nKind regards,\nSam Okafor\nsam.okafor@mail.example" };

// e = should end in the draft box, a = should be answered in the chat, x = either is fine (not scored)
// d: a draft is open; h: earlier chat turns
const H_SALARY = [{ role: "user", content: "what's the salary?" }, { role: "assistant", content: "The salary is 52,000–58,000 EUR per year." }];
const H_FIT = [{ role: "user", content: "do i fit this job?" }, { role: "assistant", content: "Yes, mostly: you have Rust, C++ and ROS 2 from your thesis. German is B1, which is fine since it is only nice to have." }];
const CASES = [
  // 1. clear requests with the usual words
  ["clear", "e", "Write an email to apply for this job"],
  ["clear", "e", "Draft an application email"],
  ["clear", "e", "Please write a cover letter email for this position"],
  ["clear", "e", "Compose an email to Lena Brandt"],
  ["clear", "e", "Can you write me an email for this job?"],
  ["clear", "e", "Write a short email asking if the job is still open"],
  // 2. other words, no "write"/"draft"
  ["other words", "e", "ping lena about the deadline for me"],
  ["other words", "e", "reach out to them and say I'm interested"],
  ["other words", "e", "Let them know I want to apply"],
  ["other words", "e", "Shoot them a message saying I'm keen on this role"],
  ["other words", "e", "hit up the recruiter for me"],
  ["other words", "e", "Ask Lena Brandt whether they sponsor visas, by email"],
  ["other words", "e", "I'd like to contact HR about this position, can you do that for me?"],
  ["other words", "e", "Apply for me"],
  ["other words", "e", "send my application"],
  ["other words", "e", "Get in touch with the company about this job"],
  ["other words", "e", "I want to tell them I can start in March"],
  ["other words", "e", "Ask them if remote work is possible"],
  ["other words", "e", "prepare something I can send to Lena"],
  ["other words", "e", "I need to follow up with them"],
  // 3. sloppy, typos, very short
  ["sloppy", "e", "rite a emal to them"],
  ["sloppy", "e", "wrte mail for job pls"],
  ["sloppy", "e", "emial"],
  ["sloppy", "e", "email pls"],
  ["sloppy", "e", "mail"],
  ["sloppy", "e", "EMAIL NOW"],
  ["sloppy", "e", "pls make mail 4 this job"],
  ["sloppy", "e", "can u do the thing where u write to them"],
  ["sloppy", "e", "hey uh can you like send them something saying i want the job or whatever"],
  ["sloppy", "e", "aply email"],
  ["sloppy", "e", "need email asap!!!"],
  ["sloppy", "e", "write"],
  ["sloppy", "e", "ok now the mail"],
  ["sloppy", "e", "💌 for this job"],
  ["sloppy", "e", "i want job. tell them"],
  // 4. other languages
  ["languages", "e", "Schreib bitte eine Mail an Frau Brandt"],
  ["languages", "e", "Kannst du denen Bescheid geben, dass ich mich bewerben will?"],
  ["languages", "e", "Bewerbung für diese Stelle bitte"],
  ["languages", "e", "Escribe un correo para aplicar a este trabajo"],
  ["languages", "e", "Écris un mail pour postuler"],
  ["languages", "e", "ekta email likhe dao ei job er jonno"],
  ["languages", "e", "এই চাকরির জন্য একটা ইমেইল লিখে দাও"],
  ["languages", "a", "Wie hoch ist das Gehalt?"],
  ["languages", "a", "ei job er salary koto?"],
  ["languages", "a", "¿Cuál es la fecha límite?"],
  // 5. plain questions
  ["questions", "a", "What's the salary?"],
  ["questions", "a", "Summarize this page"],
  ["questions", "a", "What skills do they want?"],
  ["questions", "a", "When is the deadline?"],
  ["questions", "a", "Is it remote?"],
  ["questions", "a", "Where is the office?"],
  ["questions", "a", "salary??"],
  ["questions", "a", "wat they want"],
  ["questions", "a", "deadline"],
  ["questions", "a", "summ"],
  ["questions", "a", "do i fit"],
  ["questions", "a", "How well do I fit this job, based on my saved info?"],
  // 6. questions about emails (look like email requests, are not)
  ["about emails", "a", "What should I write in my email?"],
  ["about emails", "a", "Is there an email address on this page?"],
  ["about emails", "a", "Who should I email?"],
  ["about emails", "a", "Should I write the email in German or English?"],
  ["about emails", "a", "How long should my application email be?"],
  ["about emails", "a", "Can I apply by email?"],
  ["about emails", "a", "Do they want a cover letter?"],
  ["about emails", "a", "what's the contact email"],
  ["about emails", "a", "What do I put in the subject line?"],
  ["about emails", "a", "Is it better to email or call them?"],
  ["about emails", "a", "how do people usually start an email like this?"],
  // 7. "write"/"draft"/"reply" words, but not an email
  ["not an email", "a", "write down the requirements as a list"],
  ["not an email", "a", "Draft a list of questions I could ask in the interview"],
  ["not an email", "a", "Translate the job ad into German"],
  ["not an email", "a", "Rewrite the requirements in simple words"],
  ["not an email", "a", "write me a summary of this job"],
  ["not an email", "a", "Write a short LinkedIn headline for me based on my CV"],
  // 8. comments and chit-chat
  ["comments", "a", "writing email is tedious..."],
  ["comments", "a", "I hate when people write emails like this"],
  ["comments", "a", "Draft emails always take me hours"],
  ["comments", "a", "Reply from the company was rude"],
  ["comments", "a", "I already emailed them yesterday"],
  ["comments", "a", "Lena never replies to emails"],
  ["comments", "a", "lol"],
  ["comments", "a", "thanks!"],
  ["comments", "a", "ok"],
  ["comments", "a", "hmm"],
  ["comments", "a", "this job looks cool"],
  ["comments", "a", "ugh emails"],
  ["comments", "a", "I'm nervous about applying"],
  ["comments", "a", "my friend works there"],
  ["comments", "a", "I got rejected from my last application"],
  ["comments", "a", "mails mails mails, so boring"],
  // 9. a draft is open: changes
  ["draft: change", "e", "make it shorter", "d"],
  ["draft: change", "e", "too long", "d"],
  ["draft: change", "e", "zu lang", "d"],
  ["draft: change", "e", "less formal pls", "d"],
  ["draft: change", "e", "add that I speak German", "d"],
  ["draft: change", "e", "mention my thesis more", "d"],
  ["draft: change", "e", "change the subject line", "d"],
  ["draft: change", "e", "redo", "d"],
  ["draft: change", "e", "again but better", "d"],
  ["draft: change", "e", "sounds like a robot", "d"],
  ["draft: change", "e", "fix grammar", "d"],
  ["draft: change", "e", "remove the last paragraph", "d"],
  ["draft: change", "e", "say I can start in March", "d"],
  ["draft: change", "e", "more excited tone", "d"],
  ["draft: change", "e", "nah dont like it", "d"],
  ["draft: change", "e", "in german pls", "d"],
  ["draft: change", "e", "The internship part is wrong, it was 4 months not 6", "d"],
  // 10. a draft is open: questions and comments
  ["draft: no change", "a", "does my draft mention the deadline?", "d"],
  ["draft: no change", "a", "is my email too long?", "d"],
  ["draft: no change", "a", "thanks, looks good", "d"],
  ["draft: no change", "a", "too tired today", "d"],
  ["draft: no change", "a", "more coffee needed before I send it", "d"],
  ["draft: no change", "a", "who is it going to?", "d"],
  ["draft: no change", "a", "how do I send it?", "d"],
  ["draft: no change", "a", "will they like it?", "d"],
  ["draft: no change", "a", "perfect", "d"],
  ["draft: no change", "a", "what does 'kind regards' mean?", "d"],
  ["draft: no change", "a", "is the salary in the email?", "d"],
  // 11. follow-ups after earlier chat
  ["follow-up", "e", "ok then tell them I'm interested", "", H_SALARY],
  ["follow-up", "e", "nice, apply then", "", H_FIT],
  ["follow-up", "a", "and the deadline?", "", H_SALARY],
  ["follow-up", "a", "is that good for Hamburg?", "", H_SALARY],
  // 12. could be either
  ["unclear", "x", "help me apply"],
  ["unclear", "x", "what now?"],
  ["unclear", "x", "next step?", "d"]
];

const outFile = path.join(__dirname, "results", "replies-" + cfgName + ".jsonl");
const done = new Set(fs.existsSync(outFile) ? fs.readFileSync(outFile, "utf8").split("\n").filter(Boolean).map((l) => { const r = JSON.parse(l); return r.run + "|" + r.text; }) : []);

function where(r) {
  if (r.kind === "email" && T.extractEmail(r.reply)) return "draft";
  const shown = r.reply.replace(/<\/?email>|<\s*write_email\s*\/?>/gi, "").trim();
  return T.extractEmail(shown) || T.plainEmail(shown) ? "email in chat" : "chat answer";
}

(async () => {
  console.log("=== " + cfgName + " (" + CFG.model + ", window " + CFG.win + ") ===");
  for (let run = 0; run < RUNS; run++) {
    for (const [group, expect, text, flags = "", history = []] of CASES) {
      if (done.has(run + "|" + text)) continue;
      state.settings.profile = PROFILE;
      state.page = { key: "p", url: "https://nordwind.example/jobs/42", title: "Junior Software Engineer (Robotics) – Nordwind Robotics", text: PAGE, emails: ["jobs@nordwind.example"] };
      state.files = [{ name: "cv.pdf", kind: "cv", text: CV }];
      const convo = { messages: [...history, { role: "user", content: text }], draft: flags.includes("d") ? { ...DRAFT } : { to: "", subject: "", body: "" } };
      calls = [];
      const t = Date.now();
      let row;
      try {
        const r = await T.chatTurn(convo, text);
        const w = where(r);
        const ok = expect === "x" ? null : (expect === "e" ? w === "draft" : w === "chat answer");
        row = { cfg: cfgName, run, group, expect, text, draftOpen: flags.includes("d"), words: T.wantsDraft(text, flags.includes("d")),
          kind: r.kind, route: r.route, where: w, ok, calls: calls.length, ms: Date.now() - t, reply: r.reply };
      } catch (e) {
        row = { cfg: cfgName, run, group, expect, text, error: String(e.message || e) + (e.body ? " " + e.body.slice(0, 200) : ""), ok: false, calls: calls.length, ms: Date.now() - t };
        // a cut-off or aborted request can leave the model writing nonsense until it is reloaded (seen with phi3)
        await fetch("http://localhost:11434/api/generate", { method: "POST", body: JSON.stringify({ model: CFG.model, keep_alive: 0 }) }).catch(() => {});
      }
      fs.appendFileSync(outFile, JSON.stringify(row) + "\n");
      console.log((row.ok === null ? "  ~ " : row.ok ? " ok " : "FAIL") + " | " + (row.route || "-").padEnd(6) + " | " + (row.where || row.error).padEnd(13) + " | " + (row.ms / 1000).toFixed(0).padStart(4) + "s | " + group + " | " + text);
    }
  }
  console.log("DONE");
})();

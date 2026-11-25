// The JavaScript side of the parity check: runs the last JavaScript version of the logic (commit eaa81d8, before the
// move to Python) on the inputs that parity.py wrote, and saves what each function returned.
// usage (run by parity.py): node old-js.js <inputs.json> <outputs.json>
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");

const COMMIT = "eaa81d8";
const repo = path.join(__dirname, "..", "..", "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "old-js-"));
execSync("git archive " + COMMIT + " src tests/harness.js | tar -x -C \"" + dir.replace(/\\/g, "/") + "\"", { cwd: repo, shell: "bash" });
const { T, ctx } = require(path.join(dir, "tests", "harness.js"))(undefined, { noInit: true });
const S = T.state;

const input = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const out = { scenarios: [], corpus: [], words: [] };

function setUp(c) {
  S.settings = { baseUrl: "", apiKey: "", model: "", ctxWindow: "", maxPage: "", temperature: "", profile: "", ...c.settings, ctxWindow: c.ctxWindow ? String(c.ctxWindow) : "" };
  S.ollamaCtx = null;
  S.page = { key: "k", ...c.page };
  S.files = c.files;
  return { messages: c.messages, draft: c.draft, shownFrom: 0, undo: null };
}

for (const sc of input.scenarios) {
  const convo = setUp(sc.ctx);
  const chat = T.buildMessages(convo, "chat");
  out.scenarios.push({
    name: sc.name,
    chat, marker: T.buildMessages(convo, "marker"), email: T.buildMessages(convo, "email"),
    draftButton: [...T.buildMessages(convo), { role: "user", content: T.DRAFT_INSTRUCTION }],
    plan: T.pagePlan(convo, "chat"),
    body: T.requestBody(S.settings, chat, [T.WRITE_EMAIL_TOOL]),
    humanize: T.humanizeMessages(convo.draft)
  });
}

const c = input.corpusCtx;
for (const item of input.corpus) {
  const convo = setUp(c);
  S.convo = convo;
  const r = item.text;
  const email = T.extractEmail(r);
  out.corpus.push({
    extract: email, plain: T.plainEmail(r),
    phrases: T.machinePhrases(r).map((f) => f.text),
    facts: [...T.hardFacts(r)],
    safe: ctx.safeFixes(r), swaps: ctx.plainSwaps(r), lang: T.langOf(r),
    sentences: ctx.sentencesOf(r).map((x) => x.text),
    frame: T.keepFrame(input.frameBefore, r),
    checked: email ? T.checkedDraft(email, S.page, convo) : null,
    report: email ? T.factReport(c.draft, email, T.factSources(convo, S.page)) : null,
    leaks: T.letterLeaks(r)
  });
}

for (const w of input.words) out.words.push(T.wantsDraft(w.text, w.draftOpen));

fs.writeFileSync(process.argv[3], JSON.stringify(out));
fs.rmSync(dir, { recursive: true, force: true });
console.log("old JavaScript:", out.scenarios.length, "scenarios,", out.corpus.length, "corpus texts,", out.words.length, "word checks");

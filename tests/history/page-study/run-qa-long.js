// Part 2: qwen3:8b answers every question of the long pages from every version.
// The memory window is set per request so the whole text fits (up to qwen3's 40,960 tokens);
// requests are sorted by window size so the model is reloaded as rarely as possible.
// usage: node run-qa-long.js   -> results/qa-long.jsonl (resumable)
"use strict";
const fs = require("fs");
const path = require("path");
const { render } = require("./lib");
const { long } = require("./pages");
const { call } = require("./prompt");
const { R, BUDGETS } = require("./longtools");

const MODEL = "qwen3:8b";
const OUT = path.join(R, "qa-long.jsonl");
const versions = JSON.parse(fs.readFileSync(path.join(R, "versions-long.json"), "utf8"));

// the same answering rules as part 1
const SYSTEM = [
  "You answer questions about a web page the user has open. The page text is between <web_page> tags.",
  "Use only the page. If the answer is not on the page, say that the page doesn't say.",
  "Lines in square brackets, such as [left out: ...] or [rest of the page cut off], mark parts of the page that were removed to save space. If the answer could be in a removed part, say so.",
  "Answer in the language of the question, in one to three sentences."
].join("\n");

const WS = Object.keys(BUDGETS);
const PAGE_LEVEL = ["A", "Dq", ...WS.flatMap((w) => ["SYS_" + w, "B_" + w, "Ocut_" + w, "Oround_" + w])];
const PER_Q = WS.flatMap((w) => ["Osearch_" + w, "Ssearch_" + w]);
const cutFromEnd = (name) => /^(B|Ocut)_/.test(name);   // these say "[rest of the page cut off]" at the end

function pageText(page, name, keepList) {
  if (name === "A") return page.blocks.join("\n");
  return render(page.blocks, new Set(keepList), cutFromEnd(name) ? { tailNote: "[rest of the page cut off]" } : {});
}

(async () => {
  const done = new Set();
  if (fs.existsSync(OUT)) fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).forEach((l) => { const r = JSON.parse(l); done.add(r.page + "|" + r.version + "|" + r.qi); });
  const tasks = [];
  const aliases = {};   // "page|qi|version" -> the version with exactly the same text, whose answer counts for it too
  for (const page of long) {
    const v = versions[page.id];
    page.questions.forEach((q, qi) => {
      const seen = new Map();
      for (const name of [...PAGE_LEVEL, ...PER_Q]) {
        const key = PER_Q.includes(name) ? name + "#" + qi : name;
        const text = pageText(page, name, v[key]);
        if (seen.has(text)) { aliases[page.id + "|" + qi + "|" + name] = seen.get(text); continue; }
        seen.set(text, name);
        if (done.has(page.id + "|" + name + "|" + qi)) continue;
        const sys = SYSTEM + "\n\nPage title: " + page.title + "\n<web_page>\n" + text + "\n</web_page>";
        // about 3 characters per token for this mix of English, German and numbers, plus room for the answer
        const need = Math.ceil(sys.length / 2.8) + 700;
        const numCtx = Math.min(40960, Math.max(4096, Math.ceil(need / 4096) * 4096));
        tasks.push({ page, q, qi, name, sys, numCtx, chars: text.length });
      }
    });
  }
  fs.writeFileSync(path.join(R, "aliases-long.json"), JSON.stringify(aliases));
  tasks.sort((a, b) => a.numCtx - b.numCtx);
  console.log(tasks.length, "answers to make; windows:", [...new Set(tasks.map((t) => t.numCtx))].join(" "));
  let n = 0;
  for (const t of tasks) {
    let r = null;
    for (let a = 0; a < 3 && !r; a++) {
      try { r = await call(MODEL, [{ role: "system", content: t.sys }, { role: "user", content: t.q.q }], 300, undefined, t.numCtx); }
      catch (e) { console.log("retry", t.page.id, t.name, t.qi, String(e.message || e)); }
    }
    if (!r) { console.log("FAILED", t.page.id, t.name, t.qi); continue; }
    fs.appendFileSync(OUT, JSON.stringify({ page: t.page.id, version: t.name, qi: t.qi, type: t.q.type, answer: r.text.trim(), chars: t.chars, numCtx: t.numCtx, promptTokens: r.usage.prompt_tokens, outTokens: r.usage.completion_tokens, ms: r.ms }) + "\n");
    if (++n % 50 === 0) console.log(new Date().toISOString().slice(11, 19), n, "answers", t.page.id, t.name, "window", t.numCtx);
  }
  console.log("DONE", n, "new answers");
})();

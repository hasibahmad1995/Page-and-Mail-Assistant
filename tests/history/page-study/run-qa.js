// Step 3: qwen3:8b answers every question from several versions of each page.
// usage: node run-qa.js [versions=A,Bq,Cq,Dp,Dq,Dq+]
// Writes results/qa.jsonl (resumable).
"use strict";
const fs = require("fs");
const path = require("path");
const { render } = require("./lib");
const { test } = require("./pages");
const { call } = require("./prompt");

const MODEL = "qwen3:8b";
const VERSIONS = (process.argv[2] || "A,Bq,Cq,Dp,Dq,Dq+").split(",");
const R = path.join(__dirname, "results");
const OUT = path.join(R, "qa.jsonl");
const versions = JSON.parse(fs.readFileSync(path.join(R, "versions.json"), "utf8"));

// the same answering rules for every version; only the page text differs
const SYSTEM = [
  "You answer questions about a web page the user has open. The page text is between <web_page> tags.",
  "Use only the page. If the answer is not on the page, say that the page doesn't say.",
  "Lines in square brackets, such as [left out: ...] or [rest of the page cut off], mark parts of the page that were removed to save space. If the answer could be in a removed part, say so.",
  "Answer in the language of the question, in one to three sentences."
].join("\n");

function pageText(page, name) {
  const keep = new Set(versions[page.id][name]);
  if (name === "A") return page.blocks.join("\n");
  // the cut-from-the-top version says so at the end, like a cut page would
  return render(page.blocks, keep, name.startsWith("B") ? { tailNote: "[rest of the page cut off]" } : {});
}

(async () => {
  const done = new Set();
  if (fs.existsSync(OUT)) fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).forEach((l) => {
    const r = JSON.parse(l); done.add(r.page + "|" + r.version + "|" + r.qi);
  });
  let n = 0;
  for (const page of test) for (const name of VERSIONS) {
    const text = pageText(page, name);
    for (let qi = 0; qi < page.questions.length; qi++) {
      if (done.has(page.id + "|" + name + "|" + qi)) continue;
      const q = page.questions[qi];
      const messages = [
        { role: "system", content: SYSTEM + "\n\nPage title: " + page.title + "\n<web_page>\n" + text + "\n</web_page>" },
        { role: "user", content: q.q }
      ];
      let r = null;
      for (let attempt = 0; attempt < 3 && !r; attempt++) {
        try { r = await call(MODEL, messages, 300); } catch (e) { console.log("retry", page.id, name, qi, String(e.message || e)); }
      }
      if (!r) continue;
      fs.appendFileSync(OUT, JSON.stringify({ page: page.id, version: name, qi, type: q.type, answer: r.text.trim(), promptTokens: r.usage.prompt_tokens, outTokens: r.usage.completion_tokens, ms: r.ms }) + "\n");
      if (++n % 50 === 0) console.log(new Date().toISOString().slice(11, 19), n, "answers", page.id, name);
    }
  }
  console.log("DONE", n, "new answers");
})();

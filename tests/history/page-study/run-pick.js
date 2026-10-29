// Step 1 of the test: a small model picks blocks, chunk by chunk.
// usage: node run-pick.js <model> [set=test|dev]
// Writes one line per model call to results/picks.jsonl; already finished calls are skipped (resumable).
"use strict";
const fs = require("fs");
const path = require("path");
const { chunk } = require("./lib");
const { SYSTEM_BASE, ENDINGS, parseLines, call: callModel } = require("./prompt");
const pages = require("./pages");

const MODEL = process.argv[2] || "phi3:latest";
const SET = process.argv[3] || "test";
const OUT = path.join(__dirname, "results", SET === "dev" ? "picks-dev.jsonl" : SET === "long" ? "picks-long.jsonl" : "picks.jsonl");
const BUDGET = SET === "dev" ? 300 : SET === "long" ? 4000 : 1200;   // characters per part

// the approved prompt; reply format chosen on the practice pages: one line per block
const SYSTEM = SYSTEM_BASE + "\n" + ENDINGS.lines;

// variants: "ov" = parts with overlap (3 repeats), "noov" = no overlap, "whole" = the whole page in one go
const VARIANTS = SET === "long" ? (process.argv[4] === "big" ? [{ name: "big", overlap: 0.1, budget: 12000, reps: 1 }] : [{ name: "ov", overlap: 0.1, budget: BUDGET, reps: 1 }]) : [
  { name: "ov", overlap: 0.1, budget: BUDGET, reps: 3 },
  { name: "noov", overlap: 0, budget: BUDGET, reps: 1 },
  { name: "whole", overlap: 0, budget: Infinity, reps: 1 }
];

function userMessage(page, part, k, n) {
  const lines = ["Page title: " + page.title, "Part " + (k + 1) + " of " + n, ""];
  part.ctx.forEach((i) => lines.push("[" + (i + 1) + "] (context) " + page.blocks[i]));
  part.own.forEach((i) => lines.push("[" + (i + 1) + "] " + page.blocks[i]));
  return lines.join("\n");
}


(async () => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const done = new Set();
  if (fs.existsSync(OUT)) fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).forEach((l) => {
    const r = JSON.parse(l); done.add([r.model, r.page, r.variant, r.rep, r.part].join("|"));
  });
  const list = SET === "dev" ? pages.dev : SET === "long" ? pages.long : pages.test;
  let calls = 0;
  for (const v of VARIANTS) for (let rep = 1; rep <= v.reps; rep++) for (const page of list) {
    const parts = chunk(page.blocks, v.budget, v.overlap);
    for (let k = 0; k < parts.length; k++) {
      const key = [MODEL, page.id, v.name, rep, k].join("|");
      if (done.has(key)) continue;
      const part = parts[k];
      const allowed = new Set([...part.ctx, ...part.own].map((i) => i + 1));
      let r, err = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try { r = await callModel(MODEL, [{ role: "system", content: SYSTEM }, { role: "user", content: userMessage(page, part, k, parts.length) }], 40 + allowed.size * 12, ["Page title", "(context)"], SET === "long" ? (v.name === "big" ? 12288 : 8192) : undefined); break; }
        catch (e) { err = String(e.message || e); await new Promise((ok) => setTimeout(ok, 3000)); }
      }
      if (!r) { console.log("FAILED", key, err); continue; }
      const picked = parseLines(r.text, [...allowed]);
      const keep = picked ? [...picked] : null;
      const line = {
        model: MODEL, page: page.id, variant: v.name, rep, part: k, parts: parts.length,
        ctx: part.ctx.map((i) => i + 1), own: part.own.map((i) => i + 1),
        keep,                                   // null = no KEEP line could be read
        finish: r.finish,
        reply: r.text.slice(0, 400), promptTokens: r.usage.prompt_tokens, outTokens: r.usage.completion_tokens, ms: r.ms
      };
      fs.appendFileSync(OUT, JSON.stringify(line) + "\n");
      calls++;
      if (calls % 25 === 0) console.log(new Date().toISOString().slice(11, 19), MODEL, calls, "calls", page.id, v.name, rep);
    }
  }
  console.log("DONE", MODEL, SET, calls, "new calls");
})();

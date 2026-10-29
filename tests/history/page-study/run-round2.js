// Part 2, overflow fix "another round": when the merged picks of a long page are still bigger than the budget,
// the same model goes over the kept blocks again with a stricter (still general) instruction, up to 3 rounds.
// Anything still too big after that is cut at the end.
// usage: node run-round2.js [model=qwen3:8b]   -> results/round2.jsonl (one line per call) and results/round2.json (final picks)
"use strict";
const fs = require("fs");
const path = require("path");
const { chunk } = require("./lib");
const { parseLines, call } = require("./prompt");
const { long } = require("./pages");
const { R, BUDGETS, loadJsonl, merged, cutKeep, keptChars } = require("./longtools");

const MODEL = process.argv[2] || "qwen3:8b";
const OUT = path.join(R, "round2.jsonl");

const SYSTEM = (pct) => [
  "You help shorten a web page so that another assistant can later answer",
  "any question about the page using less text.",
  "",
  "The blocks below were already chosen from a longer page, but together they",
  "are still too long. Keep about " + pct + " percent of them: the blocks a person",
  "would most likely need to answer questions about the page. Prefer blocks with",
  "specific facts (names, numbers, dates, prices, contact details, deadlines) and",
  "the headings above the blocks you keep. Drop blocks that repeat other blocks",
  "or add little.",
  "Blocks marked (context) repeat the end of the previous part; decide on them too.",
  "",
  "Do not rewrite or explain anything. Reply with one line per block, in the order shown, written as the block number followed by KEEP or DROP. Nothing else."
].join("\n");

(async () => {
  const picks = loadJsonl("picks-long.jsonl");
  const log = loadJsonl("round2.jsonl");
  const final = {};
  for (const page of long) {
    const first = merged(picks, MODEL, page);
    if (!first) throw new Error("no picks for " + page.id);
    final[page.id] = {};
    for (const [bname, budget] of Object.entries(BUDGETS)) {
      // the whole page fits this window: no picking at all
      if (keptChars(page.blocks, new Set(page.blocks.map((_, i) => i))) <= budget) {
        final[page.id][bname] = { rounds: 0, fits: true, beforeCut: null, keep: page.blocks.map((_, i) => i) };
        continue;
      }
      let keep = first;
      let round = 0;
      while (keptChars(page.blocks, keep) > budget && round < 3) {
        round++;
        const idx = [...keep].sort((a, b) => a - b);
        const pct = Math.max(10, Math.min(90, Math.round(100 * 0.9 * budget / keptChars(page.blocks, keep))));
        // parts over the kept blocks only; numbers stay the page's block numbers
        const sub = idx.map((i) => page.blocks[i]);
        const parts = chunk(sub, 4000, 0.1);
        const next = new Set();
        for (let k = 0; k < parts.length; k++) {
          const ctx = parts[k].ctx.map((j) => idx[j]), own = parts[k].own.map((j) => idx[j]);
          const done = log.find((r) => r.model === MODEL && r.page === page.id && r.budget === bname && r.round === round && r.part === k);
          let kept;
          if (done) kept = done.keep;
          else {
            const lines = ["Page title: " + page.title, "Part " + (k + 1) + " of " + parts.length, ""];
            ctx.forEach((i) => lines.push("[" + (i + 1) + "] (context) " + page.blocks[i]));
            own.forEach((i) => lines.push("[" + (i + 1) + "] " + page.blocks[i]));
            const nums = [...ctx, ...own].map((i) => i + 1);
            let r = null;
            for (let a = 0; a < 3 && !r; a++) {
              try { r = await call(MODEL, [{ role: "system", content: SYSTEM(pct) }, { role: "user", content: lines.join("\n") }], 40 + nums.length * 12, ["Page title", "(context)"], 8192); }
              catch (e) { console.log("retry", page.id, bname, round, k, String(e.message || e)); }
            }
            if (!r) throw new Error("failed " + page.id);
            const p = parseLines(r.text, nums);
            kept = p ? [...p] : null;
            const row = { model: MODEL, page: page.id, budget: bname, round, part: k, pct, ctx: ctx.map((i) => i + 1), own: own.map((i) => i + 1), keep: kept, finish: r.finish, promptTokens: r.usage.prompt_tokens, outTokens: r.usage.completion_tokens, ms: r.ms };
            fs.appendFileSync(OUT, JSON.stringify(row) + "\n");
            log.push(row);
          }
          (kept || [...ctx, ...own].map((i) => i + 1)).forEach((n) => next.add(n - 1));
        }
        keep = next;
        console.log(page.id, bname, "round", round, "→", keptChars(page.blocks, keep), "chars (budget " + budget + ")");
      }
      const fitted = cutKeep(page.blocks, keep, budget);
      final[page.id][bname] = { rounds: round, beforeCut: keptChars(page.blocks, keep), keep: [...fitted].sort((a, b) => a - b) };
    }
  }
  fs.writeFileSync(path.join(R, "round2.json"), JSON.stringify(final));
  console.log("DONE round2");
})();

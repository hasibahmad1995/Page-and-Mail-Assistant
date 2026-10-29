// Part 2: the versions of every long page that the answering model will see.
// Two answering windows are simulated (see longtools.js): 8k and 16k tokens, each with 4,000 tokens kept free
// for instructions, saved info, uploads, chat and the answer. For each window <w>:
//   SYS_<w>      the proposed rule: whole page if it fits; otherwise qwen3 picks; if the picks still don't fit, more rounds
//   B_<w>        first part of the page up to the room (cut from the top, like the extension today)
//   Ocut_<w>     qwen3 picks, cut at the end to fit
//   Oround_<w>   qwen3 picks, more rounds until they fit
//   Osearch_<w>#q  qwen3 picks, then a word search for the question chooses what fits (one version per question)
//   Ssearch_<w>#q  word search over the whole page, no picking (one version per question)
// plus A (whole page, any size), Dq / Dp (merged picks, no size limit).
// A version whose text is the same as another's for a page is answered once (see run-qa-long.js).
// Writes results/versions-long.json: { pageId: { name: [kept block indexes] } }
"use strict";
const fs = require("fs");
const path = require("path");
const { long } = require("./pages");
const { R, BUDGETS, loadJsonl, merged, cutKeep, searchKeep, keptChars } = require("./longtools");

const picks = loadJsonl("picks-long.jsonl");
const round2 = JSON.parse(fs.readFileSync(path.join(R, "round2.json"), "utf8"));
const out = {};
const sorted = (s) => [...s].sort((a, b) => a - b);
for (const page of long) {
  const b = page.blocks;
  const all = b.map((_, i) => i);
  const full = keptChars(b, new Set(all));
  const dq = merged(picks, "qwen3:8b", page), dp = merged(picks, "phi3:latest", page);
  const v = { A: all, Dq: sorted(dq), Dp: sorted(dp) };
  const line = [page.id, "page " + full, "Dq " + keptChars(b, dq) + " (" + Math.round(100 * keptChars(b, dq) / full) + "%)", "Dp " + keptChars(b, dp) + " (" + Math.round(100 * keptChars(b, dp) / full) + "%)"];
  for (const [w, budget] of Object.entries(BUDGETS)) {
    const fits = full <= budget;
    const r2 = round2[page.id][w];
    v["B_" + w] = sorted(cutKeep(b, new Set(all), budget));
    v["Ocut_" + w] = fits ? all : sorted(cutKeep(b, dq, budget));
    v["Oround_" + w] = r2.keep;
    v["SYS_" + w] = fits ? all : r2.keep;
    page.questions.forEach((q, qi) => {
      v["Osearch_" + w + "#" + qi] = fits ? all : sorted(searchKeep(b, sorted(dq), q.q, budget));
      v["Ssearch_" + w + "#" + qi] = fits ? all : sorted(searchKeep(b, all, q.q, budget));
    });
    line.push(w + ": " + (fits ? "fits, no picking" : "rounds " + r2.rounds + " → " + keptChars(b, new Set(r2.keep))));
  }
  out[page.id] = v;
  console.log(line.join(" | "));
}
fs.writeFileSync(path.join(R, "versions-long.json"), JSON.stringify(out));

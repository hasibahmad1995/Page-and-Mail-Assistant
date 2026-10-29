// Step 2: merge the picks into shortened versions of every page, and build the comparison versions.
// Writes results/versions.json: { pageId: { versionName: [kept block indexes] } }
"use strict";
const fs = require("fs");
const path = require("path");
const { isHard, keptChars, headKeep, randomKeep } = require("./lib");
const { test } = require("./pages");

const R = path.join(__dirname, "results");
const picks = fs.readFileSync(path.join(R, "picks.jsonl"), "utf8").split("\n").filter(Boolean).map(JSON.parse);
const short = { "phi3:latest": "p", "qwen3:8b": "q" };

// merge: a block is kept if any part kept it; a part whose reply couldn't be read keeps all its blocks
function merged(model, page, variant, rep) {
  const rows = picks.filter((r) => r.model === model && r.page === page.id && r.variant === variant && r.rep === rep);
  if (!rows.length) return null;
  if (rows.length !== rows[0].parts) throw new Error("missing parts: " + [model, page.id, variant, rep].join(" "));
  const keep = new Set();
  rows.forEach((r) => (r.keep || [...r.ctx, ...r.own]).forEach((n) => keep.add(n - 1)));
  return keep;
}

const out = {};
for (const page of test) {
  const v = {};
  v.A = page.blocks.map((_, i) => i);
  v.H = page.blocks.map((_, i) => i).filter((i) => isHard(page.blocks[i]));   // the code safety rule alone
  for (const [model, m] of Object.entries(short)) {
    for (let rep = 1; rep <= 3; rep++) {
      const k = merged(model, page, "ov", rep);
      if (k) v["D" + m + (rep === 1 ? "" : "_r" + rep)] = [...k];
    }
    const k1 = merged(model, page, "ov", 1);
    if (!k1) continue;
    const no = merged(model, page, "noov", 1);
    if (no) v["D" + m + "0"] = [...no];
    const wh = merged(model, page, "whole", 1);
    if (wh) v["D" + m + "w"] = [...wh];
    v["D" + m + "+"] = [...new Set([...k1, ...v.H])];
    // baselines at the same size as D
    const size = keptChars(page.blocks, k1);
    v["B" + m] = [...headKeep(page.blocks, size)];
    for (let s = 1; s <= 3; s++) v["C" + m + (s === 1 ? "" : "_s" + s)] = [...randomKeep(page.blocks, size, s * 7919 + page.id.charCodeAt(2))];
  }
  Object.keys(v).forEach((k) => v[k].sort((a, b) => a - b));
  out[page.id] = v;
}
fs.writeFileSync(path.join(R, "versions.json"), JSON.stringify(out));
console.log("versions per page:", Object.keys(out.p01).join(" "));

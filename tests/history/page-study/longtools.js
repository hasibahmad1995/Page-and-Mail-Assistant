// Part 2 helpers: merging the picks of long pages, and the ways to make merged picks fit a size budget.
"use strict";
const fs = require("fs");
const path = require("path");
const { keptChars } = require("./lib");

const R = path.join(__dirname, "results");
// Room for the page = the answering model's window minus what else must fit: the fixed instructions (~700 tokens),
// saved info (~300), uploads such as a CV and a cover letter (~2,000), the chat so far (~500) and the answer (~500).
// That reserve is 4,000 tokens. Tokens are turned into characters at 3.5 characters per token: the short pages
// measured 4.4 with qwen3, so 3.5 leaves a safety margin for German text and numbers.
const RESERVE_TOKENS = 4000, CHARS_PER_TOKEN = 3.5;
const WINDOWS = { w8k: 8192, w16k: 16384 };
const BUDGETS = Object.fromEntries(Object.entries(WINDOWS).map(([k, w]) => [k, Math.floor((w - RESERVE_TOKENS) * CHARS_PER_TOKEN)]));   // w8k 14,672 · w16k 43,344 characters

function loadJsonl(name) {
  const f = path.join(R, name);
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(JSON.parse) : [];
}

// merge: a block is kept if any part kept it; a part whose reply couldn't be read keeps all its blocks
function mergeRows(rows) {
  const keep = new Set();
  rows.forEach((r) => (r.keep || [...r.ctx, ...r.own]).forEach((n) => keep.add(n - 1)));
  return keep;
}

function merged(picks, model, page) {
  const rows = picks.filter((r) => r.model === model && r.page === page.id && r.variant === "ov" && r.rep === 1);
  if (!rows.length) return null;
  if (rows.length !== rows[0].parts) throw new Error("missing parts: " + model + " " + page.id);
  return mergeRows(rows);
}

// keep blocks of `keep` in page order until the budget is used up (cut at the end)
function cutKeep(blocks, keep, budget) {
  const out = new Set();
  let size = 0;
  for (const i of [...keep].sort((a, b) => a - b)) {
    if (size + blocks[i].length + 1 > budget) break;
    out.add(i); size += blocks[i].length + 1;
  }
  return out;
}

// ---------- word search (BM25) over blocks, used only to choose blocks; the text itself is never changed ----------
const STOP = new Set(("the a an and or of to in on for with is are was were be by at as it its this that from how what which who whom when where does do did can could i my me you your there any much many long page about will would should has have had not no " +
  "und der die das ist sind wie was wer wann wo welche welcher welches kann ich mit auf für von zu den dem des ein eine einen bei bis nach oder man muss es sie wird werden").split(" "));
const words = (t) => (t.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}@.\-]*/gu) || []).map((w) => w.replace(/[.\-]+$/, "")).filter((w) => w.length > 1 && !STOP.has(w));

function bm25(blocks, among, query) {
  const docs = among.map((i) => words(blocks[i]));
  const avg = docs.reduce((s, d) => s + d.length, 0) / Math.max(1, docs.length);
  const df = new Map();
  docs.forEach((d) => new Set(d).forEach((w) => df.set(w, (df.get(w) || 0) + 1)));
  const q = [...new Set(words(query))];
  return among.map((i, k) => {
    const d = docs[k];
    let s = 0;
    for (const w of q) {
      const tf = d.filter((x) => x === w || (w.length > 4 && x.startsWith(w.slice(0, -1)))).length;   // light prefix match: "deadline"/"deadlines"
      if (!tf) continue;
      const n = df.get(w) || 1;
      s += Math.log(1 + (docs.length - n + 0.5) / (n + 0.5)) * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * d.length / avg));
    }
    return [i, s];
  });
}

// best-matching blocks, each with its nearest heading and its neighbours, until the budget is used up
function searchKeep(blocks, among, query, budget) {
  const set = new Set(among);
  const scored = bm25(blocks, among, query).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
  const out = new Set();
  let size = 0;
  const add = (i) => { if (i < 0 || i >= blocks.length || out.has(i) || !set.has(i)) return true; if (size + blocks[i].length + 1 > budget) return false; out.add(i); size += blocks[i].length + 1; return true; };
  for (const [i] of scored) {
    let h = i - 1;
    while (h >= 0 && !/^#{2,3} /.test(blocks[h])) h--;
    if (!add(i)) break;
    add(h); add(i - 1); add(i + 1);
  }
  return out;
}

module.exports = { R, BUDGETS, WINDOWS, RESERVE_TOKENS, CHARS_PER_TOKEN, loadJsonl, mergeRows, merged, cutKeep, searchKeep, keptChars };

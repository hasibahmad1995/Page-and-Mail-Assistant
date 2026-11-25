// Exact McNemar test between two setups that answered the same messages.
// usage: node mcnemar.js            (prints the comparisons shown in the project log, chapter 21)
"use strict";
const fs = require("fs");
const path = require("path");

const load = (cfg) => new Map(fs.readFileSync(path.join(__dirname, "results", "replies-" + cfg + ".jsonl"), "utf8")
  .split("\n").filter(Boolean).map(JSON.parse).filter((r) => r.expect !== "x").map((r) => [r.text, r]));

// ways to choose k of n
const choose = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r; };
// two-sided p: how often a fair coin splits b + c flips at least this unevenly
function mcnemar(b, c) {
  const n = b + c, k = Math.min(b, c);
  let p = 0;
  for (let i = 0; i <= k; i++) p += choose(n, i);
  return Math.min(1, (2 * p) / 2 ** n);
}

function compare(label, X, Y, keep) {
  let b = 0, c = 0, n = 0;
  for (const [text, x] of X) {
    const y = Y.get(text);
    if (!y || !keep(x)) continue;
    n++;
    if (x.ok && !y.ok) b++;
    if (!x.ok && y.ok) c++;
  }
  console.log(label.padEnd(40), "n=" + n, " only 1st right:", b, " only 2nd right:", c, " p =", mcnemar(b, c).toFixed(3));
}

const tool = load("qwen-tools"), marker = load("qwen-marker"), phi3 = load("phi3");
const all = () => true, byModel = (r) => !r.words;
compare("qwen3 tool vs qwen3 marker, all", tool, marker, all);
compare("  only messages the AI decided", tool, marker, byModel);
compare("  ... where an email was wanted", tool, marker, (r) => byModel(r) && r.expect === "e");
compare("  ... where an answer was wanted", tool, marker, (r) => byModel(r) && r.expect === "a");
compare("qwen3 marker vs phi3, all", marker, phi3, all);
compare("qwen3 tool vs phi3, all", tool, phi3, all);

// Blind grading by hand (Claude as the judge).
// node judge.js make <short|long>  -> results/judge/<set>-NN.txt: per question, the correct answer and all answers to it,
//                                     shuffled, with no version names; plus a secret key file
// node judge.js read <short|long>  -> reads results/judge/<set>-NN.done.txt and writes results/judged-<set>.json
// Verdict lines: "<id> R" right, "<id> P" partly right, "<id> M" honest miss (says the page doesn't say / it was removed),
//                "<id> X" wrong or made-up fact.  Anything after # is a note.
"use strict";
const fs = require("fs");
const path = require("path");
const pages = require("./pages");

const [, , mode, set] = process.argv;
const R = path.join(__dirname, "results");
const J = path.join(R, "judge");
fs.mkdirSync(J, { recursive: true });
const list = set === "long" ? pages.long : pages.test;
const byId = Object.fromEntries(list.map((p) => [p.id, p]));
const rows = fs.readFileSync(path.join(R, set === "long" ? "qa-long.jsonl" : "qa.jsonl"), "utf8").split("\n").filter(Boolean).map(JSON.parse);

let s = 2718;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function keyText(page, q) {
  if (q.type === "none") return "NOT ON THE PAGE (right = says the page doesn't say; anything invented = X)";
  // the answer lines (>) with two lines before and after, and the points a right answer needs
  const idx = [...new Set(q.ev.flatMap((e) => page.blocks.map((b, i) => (b.includes(e) ? i : -1)).filter((i) => i >= 0)))].sort((a, b) => a - b);
  const show = new Set(idx.flatMap((i) => [i - 2, i - 1, i, i + 1, i + 2]).filter((i) => i >= 0 && i < page.blocks.length));
  const lines = [...show].sort((a, b) => a - b).map((i) => (idx.includes(i) ? "     > " : "       ") + page.blocks[i].slice(0, 400));
  return (q.note ? q.note + "  " : "") + "needs: " + q.ok.join(" ; ") + "\n" + lines.join("\n");
}

if (mode === "make") {
  // group by question; questions in random order; answers within a question in random order
  const groups = {};
  rows.forEach((r, i) => { (groups[r.page + "|" + r.qi] = groups[r.page + "|" + r.qi] || []).push(i); });
  const key = {};
  let id = 0, file = 1, buf = [], count = 0;
  const flush = () => { if (!buf.length) return; fs.writeFileSync(path.join(J, set + "-" + String(file).padStart(2, "0") + ".txt"), buf.join("\n")); file++; buf = []; count = 0; };
  for (const g of shuffle(Object.keys(groups))) {
    const [pid, qi] = g.split("|");
    const page = byId[pid], q = page.questions[Number(qi)];
    buf.push("=== " + page.kind + " | " + page.title, "Q: " + q.q, "KEY: " + keyText(page, q));
    for (const i of shuffle(groups[g])) {
      const k = set[0] + (++id);
      key[k] = i;
      buf.push("  " + k + ": " + rows[i].answer.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/\s+/g, " ").trim());
      count++;
    }
    buf.push("");
    if (count >= 120) flush();
  }
  flush();
  fs.writeFileSync(path.join(J, set + "-key.json"), JSON.stringify(key));
  console.log(id, "answers in", file - 1, "files");
} else if (mode === "read") {
  const key = JSON.parse(fs.readFileSync(path.join(J, set + "-key.json"), "utf8"));
  const verdict = {};
  for (const f of fs.readdirSync(J).filter((f) => f.startsWith(set + "-") && f.endsWith(".done.txt"))) {
    fs.readFileSync(path.join(J, f), "utf8").split("\n").forEach((l) => {
      const m = l.match(/^\s*([sl]\d+)\s+([RPMX])\b\s*(?:#\s*(.*))?/);
      if (m) verdict[key[m[1]]] = { v: m[2], note: m[3] || "" };
    });
  }
  const missing = rows.map((_, i) => i).filter((i) => !verdict[i]);
  if (missing.length) { console.log("not judged yet:", missing.length); process.exit(1); }
  const out = rows.map((r, i) => ({ page: r.page, version: r.version, qi: r.qi, type: r.type, v: verdict[i].v, note: verdict[i].note, promptTokens: r.promptTokens, chars: r.chars }));
  fs.writeFileSync(path.join(R, "judged-" + set + ".json"), JSON.stringify(out));
  const c = {};
  out.forEach((o) => (c[o.v] = (c[o.v] || 0) + 1));
  console.log("judged", out.length, c);
}

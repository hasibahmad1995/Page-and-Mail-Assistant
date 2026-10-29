// Step 4: grade the answers.
// Code grades what it can; unclear answers go to a blind review file (no version names, shuffled).
// usage: node grade.js            -> writes results/review.txt (+ review-key.json) for the unclear ones
//        node grade.js --final    -> reads results/review-done.txt ("<id> R" or "<id> W" per line) and writes results/grades.json
"use strict";
const fs = require("fs");
const path = require("path");
const { test } = require("./pages");

const R = path.join(__dirname, "results");
const qa = fs.readFileSync(path.join(R, "qa.jsonl"), "utf8").split("\n").filter(Boolean).map(JSON.parse);
const byId = Object.fromEntries(test.map((p) => [p.id, p]));

// "the page doesn't say" in its many forms (English and German)
const NOT_STATED = /\b(not (explicitly )?(mention|state|specif|provid|includ|list|given|say|indicat|clear|availab|found|contain|detail|addressed|present)|no (information|mention|details?|data|indication|specific)|(doesn't|does not|didn't|did not) (say|mention|state|specify|provide|include|list|indicate|contain|give|have)|isn't (mention|stat|specif|list|given|clear)|(cannot|can't|can not) (find|determine|tell|be determined|answer|confirm)|unclear|unknown|left out|cut off|removed part|nicht (angegeben|erwähnt|genannt|ersichtlich|enthalten|aufgeführt|beschrieben)|keine (Angabe|Information|Informationen|Hinweise)|geht nicht hervor|wird nicht (erwähnt|angegeben|genannt))/i;
// patterns that only say yes or no are weak: "no" also appears in "no information"
const isWeak = (p) => /^(\\b)?(no|yes|nein|ja|not)(\\b)?$/i.test(p);

function auto(row) {
  const q = byId[row.page].questions[row.qi];
  const a = row.answer.replace(/<think>[\s\S]*?<\/think>/g, "");
  const says = NOT_STATED.test(a);
  if (q.type === "none") return says ? "R" : "?";
  const strong = q.ok.filter((p) => !isWeak(p)).some((p) => new RegExp(p, "i").test(a));
  const weak = q.ok.filter(isWeak).some((p) => new RegExp(p, "i").test(a));
  if (strong) return says ? "?" : "R";
  if (weak) return says ? "?" : "R";
  return says ? "W" : "?";
}

if (!process.argv.includes("--final")) {
  const unclear = qa.map((r, i) => ({ r, i, g: auto(r) })).filter((x) => x.g === "?");
  // shuffle so the reviewer can't tell versions apart by order
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  unclear.sort(() => rnd() - 0.5);
  const key = {};
  const lines = unclear.map((x, k) => {
    const id = "x" + (k + 1);
    key[id] = x.i;
    const q = byId[x.r.page].questions[x.r.qi];
    const ans = q.type === "none" ? "(no answer on the page)" : q.ok.join(" | ") + "  ← evidence: " + q.ev.map((e) => "\"" + e + "\"").join(", ");
    return id + "\n  Q: " + q.q + "\n  KEY: " + ans + "\n  A: " + x.r.answer.replace(/\s+/g, " ") + "\n";
  });
  fs.writeFileSync(path.join(R, "review.txt"), lines.join("\n"));
  fs.writeFileSync(path.join(R, "review-key.json"), JSON.stringify(key));
  const counts = {};
  qa.forEach((r) => { const g = auto(r); counts[g] = (counts[g] || 0) + 1; });
  console.log("auto grades:", counts, "→ review.txt has", unclear.length, "items");
} else {
  const key = JSON.parse(fs.readFileSync(path.join(R, "review-key.json"), "utf8"));
  const manual = {};
  fs.readFileSync(path.join(R, "review-done.txt"), "utf8").split("\n").forEach((l) => {
    const m = l.match(/^(x\d+)\s+([RW])/);
    if (m) manual[key[m[1]]] = m[2];
  });
  const grades = qa.map((r, i) => {
    let g = auto(r);
    if (g === "?") g = manual[i];
    if (!g) throw new Error("not graded: " + i);
    return { page: r.page, version: r.version, qi: r.qi, type: r.type, right: g === "R", promptTokens: r.promptTokens, ms: r.ms };
  });
  fs.writeFileSync(path.join(R, "grades.json"), JSON.stringify(grades));
  console.log("graded", grades.length, "answers;", Object.keys(manual).length, "by hand");
}

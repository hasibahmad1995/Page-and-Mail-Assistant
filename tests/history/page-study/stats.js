// Step 5: statistics. Prints a report and writes results/report.json.
// Evidence recall works without answers; the answer part runs once results/grades.json exists.
"use strict";
const fs = require("fs");
const path = require("path");
const { evidence, keptChars } = require("./lib");
const { test } = require("./pages");

const R = path.join(__dirname, "results");
const versions = JSON.parse(fs.readFileSync(path.join(R, "versions.json"), "utf8"));
const picks = fs.readFileSync(path.join(R, "picks.jsonl"), "utf8").split("\n").filter(Boolean).map(JSON.parse);
const report = {};
const pct = (x) => (x * 100).toFixed(1) + "%";

// ---------- statistics helpers ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
// page-level cluster bootstrap: resample whole pages, recompute the statistic
function bootstrap(pagesIds, stat, n = 10000, seed = 1) {
  const r = rng(seed);
  const vals = [];
  for (let b = 0; b < n; b++) {
    const sample = pagesIds.map(() => pagesIds[Math.floor(r() * pagesIds.length)]);
    const v = stat(sample);
    if (!Number.isNaN(v)) vals.push(v);
  }
  vals.sort((a, b) => a - b);
  return [vals[Math.floor(0.025 * vals.length)], vals[Math.floor(0.975 * vals.length)]];
}
function logChoose(n, k) { let s = 0; for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i); return s; }
// exact McNemar test: only the discordant pairs count
function mcnemar(b, c) {
  const n = b + c;
  if (!n) return 1;
  const k = Math.min(b, c);
  let p = 0;
  for (let i = 0; i <= k; i++) p += Math.exp(logChoose(n, i) - n * Math.LN2);
  return Math.min(1, 2 * p);
}
function holm(tests) {
  const order = tests.map((t, i) => [t.p, i]).sort((a, b) => a[0] - b[0]);
  let prev = 0;
  order.forEach(([p, i], rank) => { prev = Math.max(prev, Math.min(1, p * (tests.length - rank))); tests[i].pHolm = prev; });
  return tests;
}
const jaccard = (a, b) => { const A = new Set(a), B = new Set(b); const inter = [...A].filter((x) => B.has(x)).length; return inter / (A.size + B.size - inter || 1); };

// ---------- 1. evidence recall: is the block with the answer still there? ----------
const items = [];   // one per answerable question
test.forEach((page) => page.questions.forEach((q, qi) => {
  if (q.type === "none") return;
  items.push({ page: page.id, qi, type: q.type, ev: evidence(page, q) });
}));
const names = Object.keys(versions.p01).filter((n) => test.every((p) => versions[p.id][n]));
const kept = {};   // kept[version][itemIndex] = 0/1
names.forEach((n) => { kept[n] = items.map((it) => (it.ev.every((i) => versions[it.page][n].includes(i)) ? 1 : 0)); });
const ids = test.map((p) => p.id);
const rate = (n, sample, filter = () => true) => {
  let k = 0, t = 0;
  sample.forEach((pid) => items.forEach((it, i) => { if (it.page === pid && filter(it)) { k += kept[n][i]; t++; } }));
  return t ? k / t : NaN;
};
const size = (n) => {
  const r = test.map((p) => keptChars(p.blocks, new Set(versions[p.id][n])) / keptChars(p.blocks, new Set(versions[p.id].A))).sort((a, b) => a - b);
  return { median: r[Math.floor(r.length / 2)], q1: r[Math.floor(r.length / 4)], q3: r[Math.floor((3 * r.length) / 4)] };
};
console.log("\n=== 1. Evidence kept (" + items.length + " answerable questions on " + ids.length + " pages) ===");
console.log("version   kept    95% CI            size (median, IQR)   main   deep   page");
report.evidence = {};
names.forEach((n) => {
  const r = rate(n, ids), ci = bootstrap(ids, (s) => rate(n, s)), sz = size(n);
  const byType = ["main", "deep", "page"].map((t) => rate(n, ids, (it) => it.type === t));
  report.evidence[n] = { rate: r, ci, size: sz, byType };
  console.log(n.padEnd(9), pct(r).padStart(6), ("[" + pct(ci[0]) + ", " + pct(ci[1]) + "]").padEnd(17), (pct(sz.median) + " (" + pct(sz.q1) + "–" + pct(sz.q3) + ")").padEnd(20), byType.map((x) => pct(x).padStart(6)).join(" "));
});

// paired comparisons on evidence
const pairTest = (a, b, label, vec) => {
  let bb = 0, cc = 0;
  vec[a].forEach((x, i) => { const y = vec[b][i]; if (x && !y) bb++; if (!x && y) cc++; });
  return { label, a, b, aOnly: bb, bOnly: cc, p: mcnemar(bb, cc) };
};
const evTests = [];
for (const m of ["p", "q"]) {
  if (!kept["D" + m]) continue;
  evTests.push(pairTest("D" + m, "B" + m, "picking vs cut-from-top (" + m + ")", kept));
  evTests.push(pairTest("D" + m, "C" + m, "picking vs random (" + m + ")", kept));
  evTests.push(pairTest("D" + m, "D" + m + "0", "overlap vs no overlap (" + m + ")", kept));
  evTests.push(pairTest("D" + m + "+", "D" + m, "with vs without safety rule (" + m + ")", kept));
  evTests.push(pairTest("D" + m, "D" + m + "w", "in parts vs whole page at once (" + m + ")", kept));
}
if (kept.Dq && kept.Dp) evTests.push(pairTest("Dq", "Dp", "qwen3 vs phi3", kept));
holm(evTests);
console.log("\nPaired tests on evidence (McNemar, exact; Holm-corrected):");
evTests.forEach((t) => console.log("  " + t.label.padEnd(42), t.a + " only:", String(t.aOnly).padStart(3), " " + t.b + " only:", String(t.bOnly).padStart(3), " p =", t.p.toPrecision(2), " p(Holm) =", t.pHolm.toPrecision(2)));
report.evidenceTests = evTests;

// stability over 3 repeats
console.log("\nStability over 3 repeats (Jaccard of kept blocks; evidence kept per repeat):");
report.stability = {};
for (const m of ["p", "q"]) {
  const reps = ["D" + m, "D" + m + "_r2", "D" + m + "_r3"];
  if (!reps.every((n) => kept[n])) continue;
  const js = [];
  test.forEach((p) => { js.push(jaccard(versions[p.id][reps[0]], versions[p.id][reps[1]]), jaccard(versions[p.id][reps[0]], versions[p.id][reps[2]]), jaccard(versions[p.id][reps[1]], versions[p.id][reps[2]])); });
  const meanJ = js.reduce((a, b) => a + b, 0) / js.length;
  const perRep = reps.map((n) => rate(n, ids));
  // questions whose evidence is kept in some repeats but not all
  const flaky = items.filter((_, i) => { const s = reps.reduce((a, n) => a + kept[n][i], 0); return s > 0 && s < 3; }).length;
  report.stability[m] = { meanJaccard: meanJ, perRep, flaky };
  console.log("  " + m + ": mean Jaccard " + meanJ.toFixed(3) + ", evidence kept per repeat " + perRep.map(pct).join(" / ") + ", questions kept only sometimes: " + flaky);
}

// misses: which evidence did picking drop?
console.log("\nEvidence dropped by picking (Dq / Dp, repeat 1):");
items.forEach((it, i) => {
  const miss = ["Dq", "Dp"].filter((n) => kept[n] && !kept[n][i]);
  if (miss.length) {
    const page = test.find((p) => p.id === it.page);
    console.log("  " + miss.join("+").padEnd(6), it.page, it.type.padEnd(5), page.questions[it.qi].q.slice(0, 60), "→ \"" + page.blocks[it.ev[0]].slice(0, 50) + "\"");
  }
});

// picking cost
const pickCost = {};
for (const model of ["phi3:latest", "qwen3:8b"]) {
  const rows = picks.filter((r) => r.model === model && r.variant === "ov" && r.rep === 1);
  if (!rows.length) continue;
  pickCost[model] = {
    calls: rows.length, promptTokens: rows.reduce((a, r) => a + (r.promptTokens || 0), 0), outTokens: rows.reduce((a, r) => a + (r.outTokens || 0), 0),
    seconds: rows.reduce((a, r) => a + r.ms, 0) / 1000, unreadable: rows.filter((r) => !r.keep).length, cutOff: rows.filter((r) => r.finish === "length").length
  };
}
report.pickCost = pickCost;
console.log("\nPicking cost (all 25 pages, overlap run 1):", JSON.stringify(pickCost));

// ---------- 2. answers ----------
// my blind hand grades (judge.js) are used when they exist; partly right counts as not right
const judgedFile = path.join(R, "judged-short.json");
const gradesFile = fs.existsSync(judgedFile) ? judgedFile : path.join(R, "grades.json");
if (fs.existsSync(gradesFile)) {
  const grades = JSON.parse(fs.readFileSync(gradesFile, "utf8")).map((g) => (g.v ? { ...g, right: g.v === "R" } : g));
  if (grades[0].v) {
    console.log("\nKinds of answers per version (R right, P partly right, M honest miss, X wrong or made up):");
    [...new Set(grades.map((g) => g.version))].forEach((v) => {
      const c = { R: 0, P: 0, M: 0, X: 0 };
      grades.filter((g) => g.version === v).forEach((g) => c[g.v]++);
      console.log("  " + v.padEnd(5), Object.entries(c).map(([k, n]) => k + " " + String(n).padStart(3)).join("  "));
    });
  }
  const vnames = [...new Set(grades.map((g) => g.version))];
  const key = (g) => g.page + "|" + g.qi;
  const right = {};
  vnames.forEach((v) => { right[v] = {}; grades.filter((g) => g.version === v).forEach((g) => (right[v][key(g)] = g.right ? 1 : 0)); });
  const qkeys = Object.keys(right.A);
  const acc = (v, sample, filter = () => true) => {
    let k = 0, t = 0;
    sample.forEach((pid) => qkeys.forEach((qk) => { if (qk.startsWith(pid + "|") && filter(qk)) { k += right[v][qk]; t++; } }));
    return t ? k / t : NaN;
  };
  const typeOf = Object.fromEntries(grades.filter((g) => g.version === "A").map((g) => [key(g), g.type]));
  console.log("\n=== 2. Right answers (" + qkeys.length + " questions, answered by qwen3:8b) ===");
  console.log("version   right   95% CI             main   deep   page   none   avg prompt tokens");
  report.answers = {};
  vnames.forEach((v) => {
    const a = acc(v, ids), ci = bootstrap(ids, (s) => acc(v, s));
    const byType = ["main", "deep", "page", "none"].map((t) => acc(v, ids, (qk) => typeOf[qk] === t));
    const tok = grades.filter((g) => g.version === v).reduce((s, g) => s + (g.promptTokens || 0), 0) / qkeys.length;
    report.answers[v] = { acc: a, ci, byType, avgPromptTokens: tok };
    console.log(v.padEnd(9), pct(a).padStart(6), ("[" + pct(ci[0]) + ", " + pct(ci[1]) + "]").padEnd(18), byType.map((x) => pct(x).padStart(6)).join(" "), "  " + Math.round(tok));
  });
  // non-inferiority against the full page: margin 5 points
  console.log("\nNon-inferiority vs full page (margin −5 points; passes if the whole 95% range is above −5):");
  report.noninferiority = {};
  vnames.filter((v) => v.startsWith("D")).forEach((v) => {
    const diff = (s) => acc(v, s) - acc("A", s);
    const d = diff(ids), ci = bootstrap(ids, diff, 10000, 2);
    report.noninferiority[v] = { diff: d, ci, pass: ci[0] > -0.05 };
    console.log("  " + v.padEnd(5), "difference", (d * 100).toFixed(1), "points, 95% range [" + (ci[0] * 100).toFixed(1) + ", " + (ci[1] * 100).toFixed(1) + "] →", ci[0] > -0.05 ? "PASS" : "not shown");
  });
  const vec = {};
  vnames.forEach((v) => (vec[v] = qkeys.map((qk) => right[v][qk])));
  const aTests = [];
  [["Dq", "Bq", "picking vs cut-from-top"], ["Dq", "Cq", "picking vs random"], ["Dq+", "Dq", "with vs without safety rule"], ["Dq", "Dp", "qwen3 picks vs phi3 picks"], ["A", "Dq", "full page vs qwen3 picks"], ["A", "Dp", "full page vs phi3 picks"]]
    .filter(([a, b]) => vec[a] && vec[b]).forEach(([a, b, l]) => aTests.push(pairTest(a, b, l, vec)));
  holm(aTests);
  console.log("\nPaired tests on right answers (McNemar, exact; Holm-corrected):");
  aTests.forEach((t) => console.log("  " + t.label.padEnd(30), t.a + " only right:", String(t.aOnly).padStart(3), " " + t.b + " only right:", String(t.bOnly).padStart(3), " p =", t.p.toPrecision(2), " p(Holm) =", t.pHolm.toPrecision(2)));
  report.answerTests = aTests;
  // cost: tokens per question, and after how many questions picking pays back
  const tokA = report.answers.A.avgPromptTokens;
  Object.entries(pickCost).forEach(([model, c]) => {
    const v = model.startsWith("phi3") ? "Dp" : "Dq";
    if (!report.answers[v]) return;
    const saved = tokA - report.answers[v].avgPromptTokens;
    const perPage = (c.promptTokens + c.outTokens) / ids.length;
    console.log("\nCost (" + model + "): full page " + Math.round(tokA) + " tokens per question, picked " + Math.round(report.answers[v].avgPromptTokens) +
      " (" + pct(saved / tokA) + " less). Picking costs " + Math.round(perPage) + " tokens once per page → pays back after " + (perPage / saved).toFixed(1) + " questions.");
    report["breakEven_" + v] = { tokA, tokV: report.answers[v].avgPromptTokens, pickPerPage: perPage, questions: perPage / saved };
  });
}
fs.writeFileSync(path.join(R, "report.json"), JSON.stringify(report, null, 1));

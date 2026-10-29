// Part 2 statistics: long pages, two answering windows. Reads my blind grades (results/judged-long.json).
// For every window and version: right answers, honest misses, made-up answers, evidence kept, tokens sent
// compared to the full page, one-time picking cost. Writes results/report-long.json.
"use strict";
const fs = require("fs");
const path = require("path");
const { evidence, keptChars } = require("./lib");
const { long } = require("./pages");
const { R, BUDGETS, loadJsonl } = require("./longtools");

const judged = JSON.parse(fs.readFileSync(path.join(R, "judged-long.json"), "utf8"));
const aliases = JSON.parse(fs.readFileSync(path.join(R, "aliases-long.json"), "utf8"));
const versions = JSON.parse(fs.readFileSync(path.join(R, "versions-long.json"), "utf8"));
const round2 = JSON.parse(fs.readFileSync(path.join(R, "round2.json"), "utf8"));
const qa = loadJsonl("qa-long.jsonl");
const picks = loadJsonl("picks-long.jsonl").filter((r) => r.model === "qwen3:8b" && r.variant === "ov" && r.rep === 1);
const r2log = loadJsonl("round2.jsonl");
const pct = (x) => (x * 100).toFixed(1) + "%";
const report = {};

// ---------- the same statistics helpers as stats.js ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function bootstrap(ids, stat, n = 10000, seed = 1) {
  const r = rng(seed), vals = [];
  for (let b = 0; b < n; b++) { const v = stat(ids.map(() => ids[Math.floor(r() * ids.length)])); if (!Number.isNaN(v)) vals.push(v); }
  vals.sort((a, b) => a - b);
  return [vals[Math.floor(0.025 * vals.length)], vals[Math.floor(0.975 * vals.length)]];
}
function logChoose(n, k) { let s = 0; for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i); return s; }
function mcnemar(b, c) { const n = b + c; if (!n) return 1; let p = 0; for (let i = 0; i <= Math.min(b, c); i++) p += Math.exp(logChoose(n, i) - n * Math.LN2); return Math.min(1, 2 * p); }
function holm(tests) {
  const order = tests.map((t, i) => [t.p, i]).sort((a, b) => a[0] - b[0]);
  let prev = 0;
  order.forEach(([p, i], rank) => { prev = Math.max(prev, Math.min(1, p * (tests.length - rank))); tests[i].pHolm = prev; });
  return tests;
}

// ---------- one grade per page × question × version (a version with the same text as another shares its answer) ----------
const graded = new Map(judged.map((j) => [j.page + "|" + j.qi + "|" + j.version, j]));
const timing = new Map(qa.map((r) => [r.page + "|" + r.qi + "|" + r.version, r]));
function grade(pid, qi, name) {
  let key = pid + "|" + qi + "|" + name;
  if (!graded.has(key) && aliases[key]) key = pid + "|" + qi + "|" + aliases[key];
  const g = graded.get(key);
  if (!g) throw new Error("no grade for " + pid + "|" + qi + "|" + name);
  return { v: g.v, promptTokens: g.promptTokens, ms: timing.get(key).ms };
}
const keptFor = (pid, name, qi) => versions[pid][name] || versions[pid][name + "#" + qi];

const WS = Object.keys(BUDGETS);
const KINDS = ["SYS", "B", "Ocut", "Oround", "Osearch", "Ssearch"];
const LABEL = { A: "whole page (any size)", SYS: "proposed rule (whole if fits, else pick + rounds)", B: "first part only (today's cut)", Ocut: "pick, then cut", Oround: "pick + rounds", Osearch: "pick, then word search", Ssearch: "word search, no picking" };
const pageIds = long.map((p) => p.id);
const fullChars = Object.fromEntries(long.map((p) => [p.id, keptChars(p.blocks, new Set(p.blocks.map((_, i) => i)))]));

// rows[name] = one row per question: { pid, qi, type, pos, v, promptTokens, ms, chars, evKept }
function rowsFor(vname) {
  const out = [];
  for (const page of long) page.questions.forEach((q, qi) => {
    const g = grade(page.id, qi, vname);
    const keep = new Set(keptFor(page.id, vname, qi));
    const ev = q.type === "none" || q.type === "count" ? null : evidence(page, q);
    out.push({ pid: page.id, qi, type: q.type, pos: q.pos, v: g.v, promptTokens: g.promptTokens, ms: g.ms,
      chars: keptChars(page.blocks, keep), evKept: ev ? ev.some((i) => keep.has(i)) : null });
  });
  return out;
}
const acc = (rows, ids) => { const s = ids ? rows.filter((r) => ids.includes(r.pid)) : rows; return s.filter((r) => r.v === "R").length / s.length; };
const accBoot = (rows, sample) => { let n = 0, k = 0; sample.forEach((pid) => rows.forEach((r) => { if (r.pid === pid) { n++; if (r.v === "R") k++; } })); return k / n; };

// one-time picking cost per page (qwen3): first pass over the whole page, plus the extra rounds for this window
function pickCost(pid, w, withRounds) {
  const first = picks.filter((r) => r.page === pid);
  const rounds = withRounds ? r2log.filter((r) => r.model === "qwen3:8b" && r.page === pid && r.budget === w) : [];
  const all = [...first, ...rounds];
  return { calls: all.length, tokens: all.reduce((s, r) => s + r.promptTokens + r.outTokens, 0), sec: all.reduce((s, r) => s + r.ms, 0) / 1000 };
}

// ---------- 1. does the AI lose the plot on long pages? the whole page, answered with a window big enough ----------
const A = rowsFor("A");
console.log("=== 1. Whole long page (no cutting, window as big as needed) ===");
console.log("right:", pct(acc(A)), "CI", bootstrap(pageIds, (s) => accBoot(A, s)).map(pct).join("–"), " (short pages in part 1: 96.5%)");
const by = (rows, f) => { const m = {}; rows.forEach((r) => { const k = f(r); (m[k] = m[k] || []).push(r); }); return Object.entries(m).map(([k, rs]) => k + " " + rs.filter((r) => r.v === "R").length + "/" + rs.length).join(" · "); };
console.log("by place of the answer:", by(A, (r) => r.pos));
console.log("by question kind:", by(A, (r) => r.type));
console.log("by page:", by(A, (r) => r.pid));
report.A = { right: acc(A), byPos: by(A, (r) => r.pos), byType: by(A, (r) => r.type) };

// ---------- 2. per window ----------
report.windows = {};
for (const w of WS) {
  const budget = BUDGETS[w];
  const over = long.filter((p) => fullChars[p.id] > budget).map((p) => p.id);
  console.log("\n=== 2. Window " + w + ": room for the page " + budget + " characters; " + (long.length - over.length) + " of " + long.length + " pages fit whole ===");
  const firstPassFits = over.filter((pid) => keptChars(long.find((p) => p.id === pid).blocks, new Set(versions[pid].Dq)) <= budget).length;
  console.log("pages too big: " + over.join(" ") + "; picks fit after the first pass: " + firstPassFits + "/" + over.length +
    "; still too big after 3 rounds (had to be cut): " + over.filter((pid) => round2[pid][w].beforeCut > budget).length + "/" + over.length);
  const res = {};
  console.log(["version".padEnd(48), "right", "95% CI", "R/P/M/X", "ev kept", "page sent", "tokens/q", "sec/q", "pick once/page"].join(" | "));
  for (const kind of ["A", ...KINDS]) {
    const name = kind === "A" ? "A" : kind + "_" + w;
    const rows = rowsFor(name);
    const sub = rows.filter((r) => over.includes(r.pid));   // only the pages where the window matters
    const c = { R: 0, P: 0, M: 0, X: 0 };
    sub.forEach((r) => c[r.v]++);
    const evRows = sub.filter((r) => r.evKept !== null);
    const sent = sub.reduce((s, r) => s + r.chars, 0) / sub.reduce((s, r) => s + fullChars[r.pid], 0);
    const usesPicks = ["SYS", "Ocut", "Oround", "Osearch"].includes(kind);
    const costs = over.map((pid) => usesPicks ? pickCost(pid, w, kind === "SYS" || kind === "Oround") : { tokens: 0, sec: 0, calls: 0 });
    const pick = { tokens: costs.reduce((s, x) => s + x.tokens, 0) / over.length, sec: costs.reduce((s, x) => s + x.sec, 0) / over.length };
    const ci = bootstrap(over, (s) => accBoot(sub, s));
    res[kind] = { right: acc(sub), ci, counts: c, evKept: evRows.filter((r) => r.evKept).length / evRows.length, pageSent: sent,
      tokensPerQ: sub.reduce((s, r) => s + r.promptTokens, 0) / sub.length, secPerQ: sub.reduce((s, r) => s + r.ms, 0) / sub.length / 1000, pick, rows: sub };
    console.log([((kind === "A" ? "A " : name + " ") + LABEL[kind]).padEnd(48), pct(acc(sub)), ci.map(pct).join("–"), [c.R, c.P, c.M, c.X].join("/"),
      pct(res[kind].evKept), pct(sent), Math.round(res[kind].tokensPerQ), res[kind].secPerQ.toFixed(1),
      usesPicks ? Math.round(pick.tokens) + " tok, " + Math.round(pick.sec) + " s" : "-"].join(" | "));
  }
  // paired tests on the same questions: each way of fitting against the proposed rule, and against the whole page
  const tests = [];
  for (const kind of KINDS.filter((k) => k !== "SYS")) {
    let b = 0, c = 0;
    res.SYS.rows.forEach((r, i) => { const o = res[kind].rows[i]; if (r.v === "R" && o.v !== "R") b++; if (r.v !== "R" && o.v === "R") c++; });
    tests.push({ name: "SYS vs " + kind, b, c, p: mcnemar(b, c) });
  }
  for (const kind of KINDS) {
    let b = 0, c = 0;
    res.A.rows.forEach((r, i) => { const o = res[kind].rows[i]; if (r.v === "R" && o.v !== "R") b++; if (r.v !== "R" && o.v === "R") c++; });
    tests.push({ name: "A vs " + kind, b, c, p: mcnemar(b, c) });
  }
  holm(tests);
  console.log("paired tests (b = only the first right, c = only the second right):");
  tests.forEach((t) => console.log("  " + t.name.padEnd(18), "b " + t.b, "c " + t.c, "p " + t.p.toFixed(4), "p(Holm) " + t.pHolm.toFixed(4)));
  // non-inferiority against the whole page, margin 5 points
  for (const kind of KINDS) {
    const d = (s) => accBoot(res[kind].rows, s) - accBoot(res.A.rows, s);
    const ci = bootstrap(over, d);
    console.log("  " + (kind + " − A").padEnd(16), "diff " + ((res[kind].right - res.A.right) * 100).toFixed(1) + " points, CI " + ci.map((x) => (x * 100).toFixed(1)).join("…") + (ci[0] > -0.05 ? "  → no worse than the whole page (within 5 points)" : "  → not shown to be as good"));
  }
  console.log("by question kind (pages too big only):");
  for (const kind of ["A", "SYS", "Ssearch", "Osearch"]) console.log("  " + kind.padEnd(8), by(res[kind].rows, (r) => r.type));
  report.windows[w] = Object.fromEntries(Object.entries(res).map(([k, v]) => [k, { ...v, rows: undefined }]));
  report.windows[w].tests = tests;
}
fs.writeFileSync(path.join(R, "report-long.json"), JSON.stringify(report, null, 1));

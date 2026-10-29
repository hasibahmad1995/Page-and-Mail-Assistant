// print the blocks around a question's evidence: node ctx.js <pageId> <qi> [n]
const pages = require("./pages"); const all = [...pages.test, ...pages.long];
const [, , id, qi, n = 4] = process.argv; const p = all.find((x) => x.id === id); const q = p.questions[qi];
console.log("Q:", q.q, "| ok:", q.ok.join(" ; "));
const idx = [...new Set(q.ev.flatMap((e) => p.blocks.map((b, i) => (b.includes(e) ? i : -1)).filter((i) => i >= 0)))];
idx.forEach((i) => { for (let k = Math.max(0, i - n); k <= Math.min(p.blocks.length - 1, i + +n); k++) console.log((k === i ? ">" : " ") + k, p.blocks[k]); console.log("--"); });

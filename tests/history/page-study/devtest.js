// Practice pages only: compare reply formats for the picking prompt.
// usage: node devtest.js <model> <format: list|lines> [reps]
"use strict";
const { chunk, parseKeep } = require("./lib");
const { dev } = require("./pages");
const { SYSTEM_BASE, ENDINGS, parseLines, call } = require("./prompt");

const [, , MODEL = "phi3:latest", FORMAT = "list", REPS = "2"] = process.argv;

(async () => {
  for (let rep = 1; rep <= Number(REPS); rep++) for (const page of dev) {
    const parts = chunk(page.blocks, 300, 0.1);
    for (let k = 0; k < parts.length; k++) {
      const p = parts[k];
      const lines = ["Page title: " + page.title, "Part " + (k + 1) + " of " + parts.length, ""];
      p.ctx.forEach((i) => lines.push("[" + (i + 1) + "] (context) " + page.blocks[i]));
      p.own.forEach((i) => lines.push("[" + (i + 1) + "] " + page.blocks[i]));
      const nums = [...p.ctx, ...p.own].map((i) => i + 1);
      const r = await call(MODEL, [{ role: "system", content: SYSTEM_BASE + "\n" + ENDINGS[FORMAT] }, { role: "user", content: lines.join("\n") }], FORMAT === "lines" ? 40 + nums.length * 12 : 200);
      const keep = FORMAT === "lines" ? parseLines(r.text, nums) : parseKeep(r.text);
      const shown = nums.map((n) => (keep && keep.has(n) ? "K" : "-") + n + ":" + page.blocks[n - 1].slice(0, 22)).join(" | ");
      console.log(rep, page.id, k, r.ms + "ms", keep ? "" : "UNREADABLE", "\n   ", shown);
    }
  }
})();

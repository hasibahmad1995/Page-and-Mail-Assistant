// The picking prompt (as approved, without the closing reply-format lines) and the two reply formats.
"use strict";

const SYSTEM_BASE = [
  "You help shorten a web page so that another assistant can later answer",
  "any question about the page using less text.",
  "",
  "You see one part of the page, split into numbered blocks. Blocks marked",
  "(context) repeat the end of the previous part, so you can follow the",
  "meaning; decide on them too.",
  "",
  "Decide for every block: keep or drop.",
  "KEEP everything a person opening this page came to read: the main text,",
  "facts, names, numbers, dates, prices, contact details, instructions,",
  "links that belong to the content, and the headings of kept text.",
  "DROP only page furniture: site menus and navigation, cookie and privacy",
  "notices, ads, share or login buttons, footer links, and lists that only",
  "point to other pages.",
  "If you are unsure about a block, KEEP it.",
  ""
].join("\n");

const ENDINGS = {
  // approved ending, but without example numbers (phi3 copied "1, 3-7, 12" literally)
  list: "Do not rewrite or explain anything. Reply with one line only:\nKEEP: followed by the numbers of the blocks to keep, separated by commas (ranges such as 4-9 are allowed).",
  // one decision per block
  lines: "Do not rewrite or explain anything. Reply with one line per block, in the order shown, written as the block number followed by KEEP or DROP. Nothing else."
};

// "12 KEEP" / "[13]: DROP" lines -> Set of kept numbers; blocks without a readable answer are kept (unsure = keep)
function parseLines(reply, nums) {
  const text = reply.replace(/<think>[\s\S]*?<\/think>/g, "");
  const said = new Map();
  for (const m of text.matchAll(/^\W*\[?(\d+)\]?\W*(KEEP|DROP)\b/gim)) if (!said.has(Number(m[1]))) said.set(Number(m[1]), m[2].toUpperCase());   // first answer counts; phi3 sometimes rambles on
  if (!said.size) return null;
  return new Set(nums.filter((n) => said.get(n) !== "DROP"));
}

// stop words are used for picking only: phi3 sometimes goes on to invent the next part of the page
// Ollama's own endpoint, so the memory window can be set per request: at the default 16384 phi3 needs 9 GB
// and spills onto the CPU (and into RAM); at 4096 both models fit 100% on the 8 GB GPU. The test prompts are far smaller.
const NUM_CTX = 4096;
async function call(model, messages, maxTokens, stop, numCtx = NUM_CTX) {
  const options = { temperature: 0.5, num_predict: maxTokens, num_ctx: numCtx };
  if (stop) options.stop = stop;
  const body = { model, messages, stream: false, options };
  if (/qwen3/.test(model)) body.think = false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), numCtx > NUM_CTX ? 600000 : 180000);
  const t0 = Date.now();
  try {
    const res = await fetch("http://localhost:11434/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal
    });
    if (!res.ok) throw new Error("HTTP " + res.status + " " + (await res.text()).slice(0, 200));
    const j = await res.json();
    const usage = { prompt_tokens: j.prompt_eval_count, completion_tokens: j.eval_count };
    // a prompt close to the window would be cut silently, so fail loudly instead
    if (usage.prompt_tokens + maxTokens > numCtx) throw new Error("prompt too long for the window: " + usage.prompt_tokens);
    return { text: (j.message && j.message.content) || "", usage, ms: Date.now() - t0, finish: j.done_reason };
  } finally { clearTimeout(timer); }
}

module.exports = { SYSTEM_BASE, ENDINGS, parseLines, call };

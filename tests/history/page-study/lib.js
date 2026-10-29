// Test bench for extractive page compression: shared helpers.
// A page is a list of blocks (one line each, roughly what innerText gives, with "## " for headings and "- " for list items).
"use strict";

const flat = (a) => a.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== "");

// ---------- page furniture generators (menus, cookie banners, footers, side lists) ----------
const furn = {
  skip: (lang = "en") => (lang === "de" ? "Zum Inhalt springen" : "Skip to main content"),
  menu: (items) => items.map((x) => x),
  cookie: (lang = "en") => lang === "de" ? [
    "Wir verwenden Cookies",
    "Wir nutzen Cookies und ähnliche Technologien, um unsere Website zu verbessern, Inhalte zu personalisieren und Zugriffe zu analysieren. Weitere Informationen finden Sie in unserer Datenschutzerklärung.",
    "Alle akzeptieren", "Nur notwendige Cookies", "Einstellungen"
  ] : [
    "We value your privacy",
    "We use cookies and similar technologies to improve your experience, personalise content and analyse our traffic. You can change your choice at any time in the cookie settings.",
    "Accept all", "Reject all", "Manage preferences"
  ],
  share: (lang = "en") => lang === "de" ? ["Teilen", "Facebook", "LinkedIn", "X", "E-Mail", "Link kopieren"] : ["Share", "Facebook", "LinkedIn", "X", "Email", "Copy link"],
  newsletter: (lang = "en") => lang === "de"
    ? ["## Newsletter abonnieren", "Erhalten Sie die neuesten Nachrichten direkt in Ihr Postfach.", "Ihre E-Mail-Adresse", "Abonnieren"]
    : ["## Subscribe to our newsletter", "Get the latest stories delivered straight to your inbox.", "Your email address", "Subscribe"],
  login: (lang = "en") => lang === "de" ? ["Anmelden", "Registrieren"] : ["Sign in", "Join now"],
  footer: (cols, copyright) => [...cols.map(([h, items]) => ["## " + h, ...items]), copyright],
  // a list of other items (jobs, articles, products); each item is 1-3 lines
  list: (heading, items) => ["## " + heading, ...items.map((it) => (Array.isArray(it) ? it : [it]))]
};

// ---------- chunking with overlap ----------
// blocks are packed into parts of at most `budget` characters; each part after the first
// starts with the last blocks of the previous part (about `overlap` of the budget, max 3 blocks).
function chunk(blocks, budget, overlap) {
  const parts = [];
  let i = 0;
  while (i < blocks.length) {
    const ctx = [];
    if (parts.length && overlap > 0) {
      const prev = parts[parts.length - 1].own;
      let size = 0;
      for (let k = prev.length - 1; k >= 0 && ctx.length < 3; k--) {
        size += blocks[prev[k]].length;
        if (ctx.length && size > budget * overlap) break;
        ctx.unshift(prev[k]);
      }
    }
    let size = ctx.reduce((s, k) => s + blocks[k].length + 8, 0);
    const own = [];
    while (i < blocks.length && (own.length === 0 || size + blocks[i].length + 8 <= budget)) {
      size += blocks[i].length + 8;
      own.push(i++);
    }
    parts.push({ ctx, own });
  }
  return parts;
}

// "KEEP: 1, 3-7, 12" -> Set of numbers; null if no KEEP line could be read
function parseKeep(reply) {
  const text = reply.replace(/<think>[\s\S]*?<\/think>/g, "");
  const m = text.match(/KEEP\s*:\s*([^\n]*)/i);
  if (!m) return null;
  const out = new Set();
  const body = m[1].replace(/\b(none|nothing)\b/i, "");
  for (const r of body.matchAll(/(\d+)\s*(?:-|–|to)\s*(\d+)|(\d+)/g)) {
    if (r[3]) out.add(Number(r[3]));
    else for (let n = Number(r[1]); n <= Number(r[2]) && n - Number(r[1]) < 500; n++) out.add(n);
  }
  return out;
}

// ---------- the code safety rule: blocks with hard facts are always kept ----------
const HARD = [
  /[\w.+-]+@[\w-]+(\.[\w-]+)+/,                                   // email
  /\[(at|ät)\]|\(at\)| at [\w-]+ dot /i,                              // disguised email
  /https?:\/\/|www\./i,                                               // link
  /\+?\d[\d ()/-]{7,}\d/,                                             // phone
  /\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b|\b\d{1,2}\.? (Jan|Feb|Mär|Mar|Apr|Ma[iy]|Jun|Jul|Aug|Sep|O[ck]t|Nov|De[cz])\w*\.? \d{4}\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w* \d{1,2},? \d{4}\b/i, // date
  /[€$£]\s?\d|\d\s?(€|EUR|USD|GBP|Euro)\b/,                           // money
  /\b[A-Z]{1,5}-?\d{2,}[-\/]?\d*\b/                                    // reference code
];
const isHard = (b) => HARD.some((re) => re.test(b));

// ---------- building a shortened page ----------
// keep: Set of block indexes (0-based). Dropped runs become one marker line made by code.
function render(blocks, keep, { markers = true, tailNote = null } = {}) {
  const out = [];
  let run = [];
  const flush = () => {
    if (!run.length) return;
    if (markers) {
      const first = blocks[run[0]].replace(/^## |^- /, "").slice(0, 50);
      out.push("[left out: " + run.length + " block" + (run.length > 1 ? "s" : "") + ", starting \"" + first + (blocks[run[0]].length > 50 ? "…" : "") + "\"]");
    }
    run = [];
  };
  blocks.forEach((b, i) => {
    if (keep.has(i)) { flush(); out.push(b); } else run.push(i);
  });
  if (tailNote && run.length) { out.push(tailNote); run = []; }
  flush();
  return out.join("\n");
}

const keptChars = (blocks, keep) => [...keep].reduce((s, i) => s + blocks[i].length + 1, 0);

// first blocks of the page until `chars` is reached (the current method: cut from the top)
function headKeep(blocks, chars) {
  const keep = new Set();
  let size = 0;
  for (let i = 0; i < blocks.length && size < chars; i++) { keep.add(i); size += blocks[i].length + 1; }
  return keep;
}

// random blocks until `chars` is reached (sanity baseline)
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function randomKeep(blocks, chars, seed) {
  const r = rng(seed);
  const order = blocks.map((_, i) => i).sort(() => r() - 0.5);
  const keep = new Set();
  let size = 0;
  for (const i of order) { if (size >= chars) break; keep.add(i); size += blocks[i].length + 1; }
  return keep;
}

// which blocks hold the answer to a question: every `ev` substring must be found in some block
function evidence(page, q) {
  return (q.ev || []).map((s) => {
    const i = page.blocks.findIndex((b) => b.includes(s));
    if (i < 0) throw new Error(page.id + ": evidence not found: " + s);
    return i;
  });
}

module.exports = { flat, furn, chunk, parseKeep, isHard, render, keptChars, headKeep, randomKeep, evidence };

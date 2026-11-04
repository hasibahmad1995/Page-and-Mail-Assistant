// Humanize: finding machine-sounding phrases and rewording the draft step by step.
import { $, state } from "./state.js";
import { noPageNotice } from "./page.js";
import { callLLM } from "./llm.js";
import { clearNotice, setBusy, setDraftStatus, showError } from "./ui.js";
import { draftParts, extractEmail, GREETING_RE, plainEmail, showDraft } from "./draft.js";
import { factReport, factSources, hardFacts } from "./factcheck.js";
import { userWriting } from "./files.js";

// "Humanize": a second pass over the draft that changes wording only; the code then checks the hard facts survived
const HUMANIZE_RULES = [
  "You edit an email so it reads as if the sender wrote it themselves: natural, plain and direct.",
  "Keep every fact exactly as it is: names, numbers, dates, reference codes, email addresses, links, skills and claims. Add no new fact, claim, detail or example.",
  "Keep the language, the greeting, the sign-off, the level of formality (e.g. German \"Sie\") and the order of the paragraphs. Keep about the same length.",
  "Change the wording where it sounds stiff or generic: use plain, everyday words, mix short and longer sentences, say things directly, and use ordinary commas and full stops.",
  "Plain is not casual: write complete, grammatical sentences that are as polite as the original, without slang.",
  "The body is plain text, without markdown, bullet points or bold.",
  "If <user_writing> is given, match its tone, sentence length and typical phrasing. Never copy names, companies, positions or facts from those letters into this email.",
  "Reply with only the edited email in exactly this format:",
  "<email>",
  "Subject: <subject line>",
  "",
  "<email body>",
  "</email>"
].join("\n");

// Phrases that often mark machine-written email, from Wikipedia's "Signs of AI writing", the words that grew most in
// text after ChatGPT (Kobak et al. 2024), and German application-writing advice. English and German only.
const MACHINE_PHRASES = [
  /\bI hope (?:this|my) (?:e-?mail|message) finds you well\b/i,
  /\bI am writing to express my (?:\w+ )?interest\b/i,
  /\bI(?: am|'m) (?:thrilled|excited|delighted|eager) to\b/i,
  /\bdelv(?:e|es|ed|ing)\b/i,
  /\bshowcas(?:e|es|ed|ing)\b/i,
  /\bunderscor(?:e|es|ed|ing)\b/i,
  /\btestament to\b/i,
  /\btapestry\b/i,
  /\bpivotal\b/i,
  /\bseamless(?:ly)?\b/i,
  /\bmeticulous(?:ly)?\b/i,
  /\bintricate\b/i,
  /\binvaluable\b/i,
  /\bfoster(?:s|ed|ing)?\b/i,
  /\bleverag(?:e|es|ed|ing)\b/i,
  /\bcutting[- ]edge\b/i,
  /\bfast[- ]paced\b/i,
  /\b(?:ever[- ])?(?:evolving|changing) landscape\b/i,
  /\bin today's \w+(?: \w+)? world\b/i,
  /\b(?:deeply |truly )?passionate about\b/i,
  /\baligns? (?:perfectly |seamlessly |closely )?with\b/i,
  /\bunique opportunity\b/i,
  /\bhon(?:e|ed|ing) my\b/i,
  /\bembark(?:ed|ing)? on\b/i,
  /\bmy (?:academic |professional |research )?journey\b/i,
  /\b(?:would|will) be a valuable asset\b/i,
  /\bI am confident that my\b/i,
  /\bThank you for your time and consideration\b/i,
  /\bI look forward to the (?:opportunity|possibility) to\b/i,
  /(?:^|[.!?]\s+)(?:Furthermore|Moreover|Additionally),/m,
  /\bnot only\b[^.\n]{1,60}\bbut also\b/i,
  /—/,
  /\bIch hoffe, (?:diese|meine) (?:E-?Mail|Nachricht) erreicht Sie\b/i,
  /\bhiermit bewerbe ich mich\b/i,
  /\bmit großem Interesse habe ich\b/i,
  /\bmit großer Begeisterung\b/i,
  /\bleidenschaftlich\w*/i,
  /\bnahtlos\w*/i,
  /\bspannende[nr]? Herausforderung\w*/i,
  /\bin der heutigen (?:schnelllebigen|dynamischen)\b/i,
  /\bwertvolle[n]? Bereicherung\b/i,
  /\bIch bin (?:fest )?davon überzeugt\b/i,
  /\bdynamische[nms]? (?:Team|Umfeld)\b/i
];

// each machine-sounding phrase once, in the order it appears in the text
export function machinePhrases(text) {
  const found = [];
  MACHINE_PHRASES.forEach((re) => {
    const m = re.exec(text);
    if (m) found.push({ text: m[0].replace(/^[.!?\s]+/, ""), index: m.index + m[0].search(/[^.!?\s]/) });
  });
  return found.sort((a, b) => a.index - b.index);
}

/* ---------- Humanize, step by step: each step may only lower the number of flagged phrases ---------- */
// Fixes the code can make itself: filler that carries no information, and punctuation.
const SAFE_FIXES = [
  [/\bI hope (?:this|my) (?:e-?mail|message) finds you well[.!]?[ \t]*/gi, ""],
  [/\bIch hoffe, (?:diese|meine) (?:E-?Mail|Nachricht) erreicht Sie[^.!\n]*[.!]?[ \t]*/gi, ""],
  // "Moreover, during my internship" -> "During my internship"
  [/(^|[.!?][ \t]+)(?:Furthermore|Moreover|Additionally),[ \t]+(\p{L})/gmu, (m, p, c) => p + c.toUpperCase()],
  [/\bThank you for your time and consideration\b/gi, "Thank you for your time"],
  [/\b([Hh])iermit bewerbe ich mich\b/g, (m, h) => (h === "H" ? "Ich" : "ich") + " bewerbe mich"],
  // a long dash between parts of a sentence -> comma (the shorter "–" is ordinary, e.g. in German, and stays)
  [/[ \t]*—[ \t]*/g, ", "]
];

function safeFixes(body) {
  let out = body;
  SAFE_FIXES.forEach(([re, to]) => { out = out.replace(re, to); });
  // a removed sentence can leave an empty line start or a doubled blank line
  return out.replace(/^[ \t]+(?=\S)/gm, "").replace(/\n{3,}/g, "\n\n");
}

// sentences with their positions; "Ref." "Dr." "z. B." and the like don't end a sentence
const ABBREV = /\b(ref|dr|prof|mr|mrs|ms|st|nr|no|ca|bzw|inkl|e\.g|i\.e|z\.\s?b|u\.\s?a|vgl|etc)\.$/i;
function sentencesOf(body) {
  const out = [];
  let start = 0;
  const end = (i) => {
    const text = body.slice(start, i).trim();
    if (text) out.push({ start: body.indexOf(text, start), text });
    start = i;
  };
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "\n") { end(i); start = i + 1; continue; }
    if (".!?".includes(ch) && (i + 1 >= body.length || /\s/.test(body[i + 1])) && !ABBREV.test(body.slice(start, i + 1))) end(i + 1);
  }
  end(body.length);
  return out;
}

// The last step of Humanize: a plain word for each flagged phrase that has one fitting any sentence.
// Used for whatever the model left behind, so a press of Humanize always ends with fewer phrases.
const verb = (forms) => (m) => forms[m.toLowerCase()] || m;
const PLAIN_SWAPS = [
  [/\bI am (?:thrilled|excited|delighted|eager) to\b/gi, "I would like to"],
  [/\bI'm (?:thrilled|excited|delighted|eager) to\b/gi, "I'd like to"],
  [/\b(?:perfectly |seamlessly |closely )?align(s?) (?:perfectly |seamlessly |closely )?with\b/gi, (m, s) => "match" + (s ? "es" : "")],
  [/\b(?:deeply |truly )?passionate about\b/gi, "interested in"],
  [/\b(hone|honed|honing) my\b/gi, (m, v) => ({ hone: "improve", honed: "improved", honing: "improving" })[v.toLowerCase()] + " my"],
  [/\bshowcas(?:e|es|ed|ing)\b/gi, verb({ showcase: "show", showcases: "shows", showcased: "showed", showcasing: "showing" })],
  [/\bunderscor(?:e|es|ed|ing)\b/gi, verb({ underscore: "show", underscores: "shows", underscored: "showed", underscoring: "showing" })],
  [/\bdelv(?:e|es|ed|ing)\b/gi, verb({ delve: "look", delves: "looks", delved: "looked", delving: "looking" })],
  [/\bleverag(?:e|es|ed|ing)\b/gi, verb({ leverage: "use", leverages: "uses", leveraged: "used", leveraging: "using" })],
  [/\bfoster(?:s|ed|ing)?\b/gi, verb({ foster: "build", fosters: "builds", fostered: "built", fostering: "building" })],
  [/\bembark(?:ed|ing)? on\b/gi, verb({ "embark on": "start", "embarked on": "started", "embarking on": "starting" })],
  [/\ba testament to\b/gi, "proof of"],
  [/\btestament to\b/gi, "proof of"],
  [/\bpivotal\b/gi, "key"],
  [/\bseamlessly\b/gi, "smoothly"],
  [/\bseamless\b/gi, "smooth"],
  [/\bmeticulously\b/gi, "carefully"],
  [/\bmeticulous\b/gi, "careful"],
  [/\bintricate\b/gi, "complex"],
  [/\ban invaluable\b/gi, "a very useful"],
  [/\binvaluable\b/gi, "very useful"],
  [/\bcutting[- ]edge\b/gi, "modern"],
  [/\bfast[- ]paced\b/gi, "busy"],
  [/\ba unique opportunity\b/gi, "an opportunity"],
  [/\bunique opportunity\b/gi, "opportunity"],
  [/\bmy academic journey\b/gi, "my studies"],
  [/\bmy professional journey\b/gi, "my career"],
  [/\bmy research journey\b/gi, "my research"],
  [/\bmy journey\b/gi, "my path"],
  [/\bbe a valuable asset\b/gi, "be a good addition"],
  [/\bI am confident that my\b/gi, "I believe my"],
  [/\bI look forward to the (?:opportunity|possibility) to\b/gi, "I would be glad to"],
  [/\bdynamic (team|environment)\b/gi, "$1"],
  [/\bmit großer Begeisterung\b/gi, "gern"],
  [/\bIch bin (?:fest )?davon überzeugt\b/g, "Ich bin sicher"],
  [/\beine wertvolle Bereicherung\b/gi, "eine Verstärkung"],
  [/\bwertvolle[n]? Bereicherung\b/gi, "Verstärkung"],
  [/\bdynamische[nms]? (Team|Umfeld)\b/gi, "$1"],
  [/\bspannende[nr]? (Herausforderung\w*)/gi, "$1"],
  [/\bnahtlos(\w*)/gi, "reibungslos$1"]
];

function plainSwaps(text) {
  let out = text;
  PLAIN_SWAPS.forEach(([re, to]) => {
    out = out.replace(re, (...args) => {
      const m = args[0];
      let r = typeof to === "function" ? to(...args) : to.replace(/\$(\d)/g, (x, n) => args[Number(n)] || "");
      // keep a capital letter at the start of a sentence
      if (/^\p{Lu}/u.test(m) && /^\p{Ll}/u.test(r)) r = r[0].toUpperCase() + r.slice(1);
      return r;
    });
  });
  return out;
}

function phraseCount(text) { return machinePhrases(text).length; }

// the model's version of one sentence is used only if it is plainly better and nothing was lost
function goodSentence(oldS, newS, lang) {
  if (!newS || newS.includes("\n") || newS.length > oldS.length * 1.6 + 20) return false;
  if (phraseCount(newS) >= phraseCount(oldS)) return false;
  const kept = hardFacts(newS);
  if ([...hardFacts(oldS)].some((f) => !kept.has(f) && !newS.toLowerCase().includes(f))) return false;
  if ([...kept].some((f) => !hardFacts(oldS).has(f))) return false;
  const l = langOf(newS + " " + newS);   // short text: count twice so the guess isn't empty
  return !lang || !l || l === lang;
}

const FIX_RULES = [
  "You improve single sentences of an email so they sound natural and plain, the way a capable person writes.",
  "For each numbered sentence, say the same thing in plain words. Keep its meaning, every name and number, its language and its politeness.",
  "Reply with only the improved sentences, numbered the same way, one per line."
].join("\n");

async function fixSentences(body, lang) {
  const flagged = sentencesOf(body).filter((s) => phraseCount(s.text) > 0);
  if (!flagged.length) return body;
  const ask = flagged.map((s, i) => (i + 1) + ". " + s.text + "\n   (sounds machine-written: " +
    machinePhrases(s.text).map((p) => "\"" + p.text + "\"").join(", ") + ")").join("\n");
  const fixed = new Map();
  for (let attempt = 0; attempt < 2 && fixed.size < flagged.length; attempt++) {
    const todo = flagged.map((s, i) => [s, i]).filter(([, i]) => !fixed.has(i));
    const list = attempt === 0 ? ask : todo.map(([s], k) => (k + 1) + ". " + s.text + "\n   (sounds machine-written: " +
      machinePhrases(s.text).map((p) => "\"" + p.text + "\"").join(", ") + ")").join("\n");
    let reply;
    try {
      reply = (await callLLM([{ role: "system", content: FIX_RULES }, { role: "user", content: "Email for context:\n" + body + "\n\nSentences to improve:\n" + list }])).content;
    } catch (e) { console.warn("[Page and Mail Assistant]", e); break; }
    const answers = new Map();
    reply.replace(/<think>[\s\S]*?<\/think>/g, "").split("\n").forEach((line) => {
      const m = line.match(/^\s*(\d+)[.)]\s*(.+?)\s*$/);
      if (m) answers.set(Number(m[1]), m[2].replace(/^["“]|["”]$/g, ""));
    });
    todo.forEach(([s, i], k) => {
      const n = attempt === 0 ? i + 1 : k + 1;
      const cand = answers.get(n);
      if (cand && goodSentence(s.text, cand, lang)) fixed.set(i, cand);
    });
  }
  // replace from the end so earlier positions stay right
  let out = body;
  [...fixed.entries()].sort((a, b) => flagged[b[0]].start - flagged[a[0]].start).forEach(([i, text]) => {
    const s = flagged[i];
    out = out.slice(0, s.start) + text + out.slice(s.start + s.text.length);
  });
  return out;
}

function humanizeMessages(draft) {
  const lines = [HUMANIZE_RULES, ...userWriting()];
  const flagged = machinePhrases(draft.body).map((f) => "\"" + f.text + "\"");
  if (flagged.length) {
    lines.push("", "These parts of the draft sound machine-written; say the same thing in plain words: " + flagged.join(", ") + ".");
  }
  const email = "<email>\nSubject: " + draft.subject + "\n\n" + draft.body.replace(/<\/?email>/gi, "") + "\n</email>";
  return [{ role: "system", content: lines.join("\n") }, { role: "user", content: email }];
}

// rough language guess from common short words; "" when unsure. Enough to notice a rewrite that switched language
// (phi3 turned a German draft into English in testing).
const DE_WORDS = new Set("und ich die der das sie ihr ihre ihnen mit für nicht ist bei auf zu den dem ein eine einen habe mich mir wir von im als bin sehr ihrer meine meinen".split(" "));
const EN_WORDS = new Set("and the i you your my with for not is at on to a have me we of as are be this that would very".split(" "));
export function langOf(text) {
  let de = 0;
  let en = 0;
  (text.toLowerCase().match(/[a-zäöüß]+/g) || []).forEach((w) => { if (DE_WORDS.has(w)) de++; if (EN_WORDS.has(w)) en++; });
  if (de + en < 8) return "";
  return de > en * 2 ? "de" : en > de * 2 ? "en" : "";
}

const CLOSING_RE = /^[ \t]*(kind regards|best regards|warm regards|regards|best wishes|best|sincerely|yours sincerely|yours faithfully|many thanks|thank you|thanks|cheers|mit freundlichen grüßen|freundliche grüße|viele grüße|beste grüße|herzliche grüße|liebe grüße)[,.!]?[ \t]*$/gim;

// The greeting and the sign-off are the user's choice (often set in saved info); models swapped them in testing
// ("Dear" -> "Hi", "Kind regards" -> "Best wishes"), so the code puts the originals back.
function keepFrame(before, after) {
  let body = after;
  const g0 = before.match(GREETING_RE);
  const g1 = body.match(GREETING_RE);
  if (g0 && g1 && g1[0].trim() !== g0[0].trim()) body = body.slice(0, g1.index) + g0[0].trim() + body.slice(g1.index + g1[0].length);
  const last = (s) => { let m = null; for (const x of s.matchAll(CLOSING_RE)) m = x; return m; };
  const c0 = last(before);
  const c1 = last(body);
  if (c0 && c1) body = body.slice(0, c1.index) + before.slice(c0.index).trim();
  return body;
}

export async function humanizeDraft() {
  if (state.busy) return;
  if (!state.page || !state.convo) { noPageNotice(); return; }
  const convo = state.convo;
  const page = state.page;
  const before = draftParts();
  if (!before.body.trim()) { $("draftBox").open = true; setDraftStatus("The draft is empty. Write or draft an email first."); return; }
  setBusy(true);
  setDraftStatus("Humanizing...");
  try {
    // Pressed again and again, a plain full rewrite brought phrases back (phi3: 8 times in 9 presses), so every step
    // below is only kept when it leaves fewer machine-sounding phrases and the same facts.
    const lang = langOf(before.body);
    const sources = factSources(convo, page);
    let body = before.body;
    let subject = before.subject;
    // 1. a full rewrite, for the flow of the whole email
    const { content: reply } = await callLLM(humanizeMessages(before));
    clearNotice();
    const email = extractEmail(reply) || plainEmail(reply);
    if (email && !(lang && langOf(email.body) && langOf(email.body) !== lang)) {
      const cand = { subject: email.subject || before.subject, body: keepFrame(before.body, email.body) };
      const r = factReport(before, cand, sources);
      if (phraseCount(cand.body) <= phraseCount(before.body) && !r.dropped.length && !r.added.length) ({ subject, body } = cand);
    }
    // 2. what the code can fix by itself: filler sentences and punctuation
    body = safeFixes(body);
    // 3. the sentences that still sound machine-written, sent back one by one and checked one by one
    if (phraseCount(body) && state.convo === convo) setDraftStatus("Fixing the remaining phrases...");
    body = await fixSentences(body, lang);
    // 4. plain words for whatever is left
    body = plainSwaps(body);
    // the recipient is never the model's to change
    const after = { to: before.to, subject, body };
    if (after.subject === before.subject && after.body === before.body) {
      if (state.convo === convo) setDraftStatus("Nothing to change: no machine-sounding phrases were found to fix.");
      return;
    }
    const report = factReport(before, after, sources);
    report.phrases = [phraseCount(before.body), phraseCount(after.body)];
    convo.draft = after;
    convo.undo = { draft: before, result: after, report };
    if (state.convo === convo) {
      showDraft();
      $("draftBox").open = true;
    }
  } catch (e) {
    if (state.convo === convo) setDraftStatus("");
    showError(e);
  } finally {
    setBusy(false);
  }
}

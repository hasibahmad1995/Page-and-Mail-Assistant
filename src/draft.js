// The email draft: taking an email out of a reply, the checks under the draft, Undo, and sending.
import { $, state } from "./state.js";
import { emailsIn } from "./page.js";
import { confirmClick, setDraftStatus } from "./ui.js";
import { langOf, machinePhrases } from "./humanize.js";
import { hardFacts } from "./factcheck.js";
import { filesOf } from "./files.js";

// "Move to draft box" under an email the model wrote in the chat; replacing a draft takes a second click
export function moveToDraft(text, btn) {
  const c = state.convo;
  if (state.busy || !c || !state.page) return;
  const email = extractEmail(text) || plainEmail(text);
  if (!email) return;
  if (c.draft.body.trim() && !confirmClick(btn, "Move to draft box")) return;
  replaceDraft(c, checkedDraft(email, state.page, c));
  showDraft();
  $("draftBox").open = true;
  setDraftStatus("Moved from the chat." + (c.draft.to ? "" : " Fill in or pick the recipient under To."));
}

export function draftParts() {
  return { to: $("draftTo").value.trim(), subject: $("draftSubject").value, body: $("draftBody").value };
}

export function showDraft() {
  const d = state.convo ? state.convo.draft : { to: "", subject: "", body: "" };
  $("draftTo").value = d.to;
  $("draftSubject").value = d.subject;
  $("draftBody").value = d.body;
  $("draftBox").open = Boolean(d.body.trim());
  setDraftStatus("");
  renderToPick();
  renderPhrases();
  renderLetterNote();
  // the Humanize result (or a replaced draft) and its Undo stay until another draft replaces it (edits by hand keep them)
  const u = state.convo && state.convo.undo;
  if (u && u.report) showFactNote(u.report);
  else if (u) showReplacedNote();
  else $("factNote").hidden = true;
}

// the machine-sounding phrases in the body, as buttons that select the phrase in the text box
function renderPhrases() {
  const box = $("phraseNote");
  const found = machinePhrases($("draftBody").value);
  box.replaceChildren();
  box.hidden = !found.length;
  if (!found.length) return;
  const label = document.createElement("span");
  label.textContent = found.length === 1
    ? "1 phrase often sounds machine-written (click to find it):"
    : found.length + " phrases often sound machine-written (click to find them):";
  box.appendChild(label);
  found.forEach((f) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = f.text === "—" ? "— (long dash)" : f.text;
    b.addEventListener("click", () => {
      const ta = $("draftBody");
      const at = ta.value.toLowerCase().indexOf(f.text.toLowerCase());
      if (at < 0) { renderPhrases(); return; }
      ta.focus();
      ta.setSelectionRange(at, at + f.text.length);
      // a text box doesn't scroll to its selection by itself: measure the text up to the phrase in a hidden copy
      const probe = ta.cloneNode();
      probe.removeAttribute("id");
      probe.style.cssText = "position:absolute;visibility:hidden;height:0;width:" + ta.offsetWidth + "px";
      probe.value = ta.value.slice(0, at);
      document.body.appendChild(probe);
      ta.scrollTop = Math.max(0, probe.scrollHeight - ta.clientHeight / 3);
      probe.remove();
    });
    box.appendChild(b);
  });
}

// Names and codes found only in the old cover letters: in a new email they were most likely copied by mistake
// ("a Kafka pipeline at Siemens Energy" turned up in a phi3 draft for another company).
const NOT_NAMES = new Set("mr mrs ms dr prof professor herr frau dear hello hi sehr liebe lieber hallo team hiring".split(" "));
function letterLeaks(body) {
  const letters = filesOf("letter");
  if (!letters.length || !body.trim()) return [];
  const others = [state.page ? state.page.text : "", state.settings.profile, ...filesOf("cv").map((f) => f.text), ...filesOf("instructions").map((f) => f.text),
    ...(state.convo ? state.convo.messages.filter((m) => m.role === "user").map((m) => m.content) : [])].join("\n").toLowerCase();
  const bodyFacts = hardFacts(body);
  const found = new Set();
  letters.forEach((f) => {
    // codes, addresses and links (plain numbers like 2023 are too common to mean anything)
    hardFacts(f.text).forEach((t) => { if (/[a-z@/-]/.test(t) && t.length >= 4 && bodyFacts.has(t) && !others.includes(t)) found.add(t); });
    const names = new Set();
    const g = f.text.match(GREETING_RE);
    if (g) (g[0].match(/\p{Lu}[\p{L}'-]+/gu) || []).forEach((w) => names.add(w));
    // capitalised words inside a sentence; in German every noun is capitalised, so only the greeting counts there
    if (langOf(f.text) !== "de") (f.text.match(/(?<=[a-z0-9,;)]\s+)\p{Lu}[\p{L}-]{2,}/gu) || []).forEach((w) => names.add(w));
    names.forEach((w) => {
      if (w.length < 3 || NOT_NAMES.has(w.toLowerCase()) || others.includes(w.toLowerCase())) return;
      if (new RegExp("(^|[^\\p{L}])" + w.replace(/[-']/g, "\\$&") + "(?![\\p{L}])", "iu").test(body)) found.add(w);
    });
  });
  return [...found];
}

export function renderLetterNote() {
  const leaks = letterLeaks($("draftBody").value);
  $("letterNote").textContent = leaks.length
    ? "⚠ Only in your old cover letters: " + leaks.join(", ") + ". Check that they belong in this email."
    : "";
}

let phraseTimer = null;
export function schedulePhrases() {
  clearTimeout(phraseTimer);
  phraseTimer = setTimeout(() => { renderPhrases(); renderLetterNote(); }, 300);
}

function showFactNote(report) {
  const parts = [];
  if (report.dropped.length) parts.push("⚠ Dropped: " + report.dropped.join(", ") + ".");
  if (report.added.length) parts.push("⚠ Added (not in the old draft, the page or your saved info): " + report.added.join(", ") + ".");
  const p = report.phrases;
  const count = p ? " Machine-sounding phrases: " + p[0] + " → " + p[1] + "." : "";
  $("factText").textContent = parts.length
    ? parts.join(" ") + count + " Check the body, or press Undo."
    : "Humanized." + count + " All numbers, links and addresses are kept.";
  $("factNote").classList.toggle("bad", parts.length > 0);
  $("factNote").hidden = false;
}

function showReplacedNote() {
  $("factText").textContent = "This draft replaced your previous one. Press Undo to get it back.";
  $("factNote").classList.remove("bad");
  $("factNote").hidden = false;
}

// while To is empty, the addresses found on the page are offered as one-click buttons under it
export function renderToPick() {
  const box = $("toPick");
  const emails = state.page ? state.page.emails : [];
  box.replaceChildren();
  box.hidden = Boolean($("draftTo").value.trim()) || !emails.length;
  if (box.hidden) return;
  const label = document.createElement("span");
  label.className = "small";
  label.textContent = "Found on the page:";
  box.appendChild(label);
  emails.forEach((e) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = e;
    b.addEventListener("click", () => {
      $("draftTo").value = e;
      if (state.convo) state.convo.draft = draftParts();
      renderToPick();
    });
    box.appendChild(b);
  });
}

/* ---------- emails in model replies ---------- */
// Finds an <email> block (or, if the model skipped the tags, a "Subject:" header) and splits it up.
export function extractEmail(reply) {
  let inner;
  let rest;
  const m = reply.match(/<email>\s*([\s\S]*?)\s*<\/email>/i);
  if (m) {
    inner = m[1];
    rest = reply.slice(0, m.index) + reply.slice(m.index + m[0].length);
  } else {
    const clean = reply.replace(/\*\*/g, "");
    if (!/^[ \t]*subject[ \t]*:/im.test(clean)) return null;
    const start = clean.search(/^[ \t]*(to|subject)[ \t]*:/im);
    inner = clean.slice(start).replace(/<\/?email>/gi, "");
    rest = clean.slice(0, start).replace(/<\/?email>/gi, "");
  }
  const lines = inner.replace(/\r\n?/g, "\n").split("\n");
  let to = "";
  let subject = "";
  let i = 0;
  for (; i < lines.length; i++) {
    const h = lines[i].replace(/\*\*/g, "").match(/^\s*(to|subject)\s*:\s*(.*)$/i);
    if (!h) break;
    if (h[1].toLowerCase() === "to") to = h[2].trim(); else subject = h[2].trim();
  }
  const body = lines.slice(i).join("\n").trim();
  if (!body) return null;
  // drop lead-in lines like "Here is your email:", and prompt parts a small model echoed back (seen with phi3)
  rest = rest.replace(/<([\w_]+)>[\s\S]*?(<\/\1>|$)/g, "").replace(/<\/?[\w_]+>/g, "")
    .split("\n").filter((l) => !/:\s*$/.test(l)).join("\n").trim();
  if (rest.length > 300) rest = "";   // the format allows one short sentence; anything longer is noise
  return { to, subject, body, rest };
}

// An email the model wrote as plain chat text: from a greeting line ("Dear Ms Keller,") to the end.
export const GREETING_RE = /^[ \t]*(dear|hello|hi|hey|greetings|good (?:morning|afternoon|evening)|sehr geehrte\w*|liebe\w*|hallo|guten tag)\b[^\n]{0,60}$/im;
export function plainEmail(reply) {
  const m = reply.match(GREETING_RE);
  if (!m) return null;
  const body = reply.slice(m.index).trim();
  if (body.split("\n").filter((l) => l.trim()).length < 3) return null;
  return { to: "", subject: "", body, rest: "" };
}

// The recipient may only be a real address found on the page or one the user typed in the chat; an address the
// model decoded from a disguise or made up is not one of them.
// When the model's choice isn't one of those, guess only if there is a single candidate; otherwise leave To
// empty and let the user pick (guessing the first address once sent an application to a privacy@ address).
export function checkedDraft(email, page, convo) {
  const allowed = new Set(page.emails.map((x) => x.toLowerCase()));
  emailsIn(convo.messages.filter((m) => m.role === "user").map((m) => m.content).join("\n"))
    .forEach((x) => allowed.add(x.toLowerCase()));
  let to = emailsIn(email.to)[0] || "";
  if (to && !allowed.has(to.toLowerCase())) to = "";
  if (!to) to = convo.draft.to || (page.emails.length === 1 ? page.emails[0] : "");
  return { to, subject: email.subject || convo.draft.subject, body: email.body };
}

export function draftNote(convo, page) {
  let note = "I've put the email in the Email draft box above.";
  if (!convo.draft.to && page.emails.length > 1) note += " Pick the recipient under To.";
  else if (!convo.draft.to) note += " Fill in the recipient under To.";
  return note;
}

// a draft that replaces another one keeps the old one for Undo
export function replaceDraft(convo, draft) {
  const before = convo.draft;
  convo.draft = draft;
  convo.undo = before.body.trim() ? { draft: before, result: draft, report: null } : null;
}

// back to the draft from before Humanize (or before it was replaced); hand edits made since then are lost,
// so that takes a second click
export function undoDraft() {
  const c = state.convo;
  if (state.busy || !c || !c.undo) return;
  const now = draftParts();
  const r = c.undo.result;
  const edited = now.to !== r.to || now.subject !== r.subject || now.body !== r.body;
  if (edited && !confirmClick($("undoBtn"), "Undo")) return;
  const humanized = Boolean(c.undo.report);
  c.draft = c.undo.draft;
  c.undo = null;
  showDraft();
  $("draftBox").open = true;
  setDraftStatus(humanized ? "Back to the draft from before Humanize." : "Back to your previous draft.");
}

export function clearDraft() {
  if (state.busy || !state.convo) return;
  const d = state.convo.draft;
  if (!d.to && !d.subject && !d.body.trim()) return;
  if (!confirmClick($("clearDraftBtn"), "Clear draft")) return;
  state.convo.draft = { to: "", subject: "", body: "" };
  state.convo.undo = null;
  showDraft();
  $("draftBox").open = true;
  setDraftStatus("Draft cleared.");
}

/* ---------- sending the draft ---------- */
function enc(s) { return encodeURIComponent(s); }

export function openGmail() {
  const d = draftParts();
  if (!d.body.trim()) { setDraftStatus("The draft is empty."); return; }
  const url = "https://mail.google.com/mail/?view=cm&fs=1&to=" + enc(d.to) +
    "&su=" + enc(d.subject) + "&body=" + enc(d.body);
  setDraftStatus(url.length > 7000 ? "Long draft: Gmail may cut it off. Use Copy if so." : "");
  chrome.tabs.create({ url });
}

export function openMailApp() {
  const d = draftParts();
  if (!d.body.trim()) { setDraftStatus("The draft is empty."); return; }
  const url = "mailto:" + enc(d.to) + "?subject=" + enc(d.subject) +
    "&body=" + enc(d.body.replace(/\r?\n/g, "\r\n"));
  const a = document.createElement("a");
  a.href = url;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function copyDraft() {
  const d = draftParts();
  const text = "To: " + d.to + "\nSubject: " + d.subject + "\n\n" + d.body;
  try {
    await navigator.clipboard.writeText(text);
    setDraftStatus("Copied.");
  } catch (e) {
    setDraftStatus("Copy failed. Select the text and copy it by hand.");
  }
}

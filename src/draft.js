// The email draft box: the checks under the draft, Undo, and sending.
import { $, state } from "./state.js";
import { confirmClick, setDraftStatus, showError } from "./ui.js";
import { post, requestContext } from "./server.js";
import { renderChat } from "./chat.js";

// "Move to draft box" under an email the model wrote in the chat; replacing a draft takes a second click.
// The server takes the email out of the text and checks the recipient, as for any other draft.
export async function moveToDraft(text, btn) {
  const c = state.convo;
  if (state.busy || !c || !state.page) return;
  let r;
  try {
    r = await post("/email-from-text", { ...requestContext(c), text });
  } catch (e) {
    showError(e);
    return;
  }
  if (!r.draft || state.convo !== c) return;
  if (c.draft.body.trim() && !confirmClick(btn, "Move to draft box")) return;
  replaceDraft(c, r.draft);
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
  renderChecks();
  showAdvice();
  // the Humanize result (or a replaced draft) and its Undo stay until another draft replaces it (edits by hand keep them)
  const u = state.convo && state.convo.undo;
  if (u && u.report) showFactNote(u.report);
  else if (u) showReplacedNote();
  else $("factNote").hidden = true;
}

/* ---------- checks under the draft, from the server ---------- */
// Machine-sounding phrases (as buttons that select the phrase in the text box), and names or codes found only in
// the old cover letters ("a Kafka pipeline at Siemens Energy" turned up in a phi3 draft for another company).
let checkToken = 0;
export async function renderChecks() {
  const token = ++checkToken;
  const body = $("draftBody").value;
  const letters = state.files.some((f) => f.kind === "letter" && f.text.trim());
  let r = { phrases: [], leaks: [] };
  if (body.trim()) {
    try {
      // the page, files and chat are only needed for the old-letter check
      r = await post("/check", { body, context: letters && state.page && state.convo ? requestContext(state.convo) : null });
    } catch (e) {
      console.warn("[Page and Mail Assistant] checks under the draft:", e);   // no server: no checks, no notice
    }
  }
  if (token !== checkToken) return;
  renderPhrases(r.phrases);
  $("letterNote").textContent = r.leaks.length
    ? "⚠ Only in your old cover letters: " + r.leaks.join(", ") + ". Check that they belong in this email."
    : "";
}

function renderPhrases(found) {
  const box = $("phraseNote");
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
      if (at < 0) { renderChecks(); return; }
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

let checkTimer = null;
export function scheduleChecks() {
  clearTimeout(checkTimer);
  checkTimer = setTimeout(renderChecks, 300);
}

function showFactNote(report) {
  const parts = [];
  if (report.dropped.length) parts.push("⚠ Dropped: " + report.dropped.join(", ") + ".");
  if (report.added.length) parts.push("⚠ Added (not in the old draft, the page or your saved info): " + report.added.join(", ") + ".");
  const p = report.phrases;
  const count = p && p.length ? " Machine-sounding phrases: " + p[0] + " → " + p[1] + "." : "";
  $("factText").textContent = parts.length
    ? parts.join(" ") + count + " Check the body, or press Undo."
    : "Humanized." + count + " All numbers, links and addresses are kept.";
  $("factNote").classList.toggle("bad", parts.length > 0);
  $("factNote").hidden = false;
}

/* ---------- the web advice used (server/research/advice.py) ---------- */
// convo.advice = { email, natural }: the advice the last email used (paid mode), each with its sources.
// Each tip shows the numbers of the pages it came from; the pages are listed below as links.
export function showAdvice() {
  const a = (state.convo && state.convo.advice) || {};
  const parts = [["How to write this kind of email", a.email], ["How to sound like a person", a.natural]]
    .filter(([, adv]) => adv && adv.items.length);
  const box = $("adviceBox");
  const body = $("adviceBody");
  body.replaceChildren();
  box.hidden = !parts.length;
  if (!parts.length) return;
  const sources = [];               // every page once, numbered in the order it is first used
  const ref = (url) => (sources.includes(url) ? sources.indexOf(url) : sources.push(url) - 1) + 1;
  const titles = {};
  let tips = 0;
  for (const [heading, adv] of parts) {
    adv.sources.forEach((s) => { titles[s.url] = s.title; });
    const h = document.createElement("h4");
    h.textContent = heading + " (" + (adv.researched ? "researched just now" : "saved " + adv.made) + ")";
    const ul = document.createElement("ul");
    for (const item of adv.items) {
      const li = document.createElement("li");
      li.textContent = item.text + " ";
      const refs = document.createElement("span");
      refs.className = "refs";
      refs.textContent = "[" + item.sources.map(ref).join(", ") + "]";
      li.appendChild(refs);
      ul.appendChild(li);
      tips++;
    }
    body.append(h, ul);
  }
  const h = document.createElement("h4");
  h.textContent = "Web pages";
  const ol = document.createElement("ol");
  for (const url of sources) {
    const li = document.createElement("li");
    if (/^https:\/\//.test(url)) {        // the server only keeps https pages; anything else is shown as text
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = titles[url] || url;
      li.appendChild(link);
    } else {
      li.textContent = url;
    }
    ol.appendChild(li);
  }
  body.append(h, ol);
  $("adviceTitle").textContent = "Web advice used: " + tips + " tips from " + sources.length + " web pages";
}

// the advice a reply used, kept with the conversation; a reply without advice clears it
export function keepAdvice(convo, r) {
  convo.advice = { email: r.advice || null, natural: r.naturalAdvice || null };
  if (state.convo === convo) showAdvice();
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

// a draft that replaces another one keeps the old one for Undo. Every draft the AI writes comes through here, so
// aiBody is the AI's text, and the rest of the box is what the user typed.
export function replaceDraft(convo, draft) {
  const before = convo.draft;
  convo.undo = before.body.trim() ? { draft: before, result: draft, report: null, aiBody: convo.aiBody } : null;
  convo.draft = draft;
  convo.aiBody = draft.body;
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
  c.aiBody = c.undo.aiBody || "";
  c.undo = null;
  showDraft();
  $("draftBox").open = true;
  setDraftStatus(humanized ? "Back to the draft from before Humanize." : "Back to your previous draft.");
}

// New email (the button was called Clear draft until 18 Dec 2026) starts a fresh email: it also closes any open question form (it shows as plain text from then on) and
// resets the question count, so the next request may ask again (Hasib, 18 Dec 2026). The chat itself stays.
export function clearDraft() {
  if (state.busy || !state.convo) return;
  const c = state.convo;
  const d = c.draft;
  const open = c.messages.filter((m) => m.questions && !m.answered);
  if (!d.to && !d.subject && !d.body.trim() && !open.length && !c.ask) return;
  if (!confirmClick($("clearDraftBtn"), "New email")) return;
  c.draft = { to: "", subject: "", body: "" };
  c.undo = null;
  c.aiBody = "";
  c.ask = null;
  open.forEach((m) => { m.answered = true; });
  if (open.length) renderChat();
  showDraft();
  $("draftBox").open = true;
  setDraftStatus("Ready for a new email. The chat stays.");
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

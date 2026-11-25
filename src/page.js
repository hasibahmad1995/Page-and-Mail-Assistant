// Reading the open tab: its text and addresses, and loading the right conversation when the tab changes.
import { $, newConvo, state } from "./state.js";
import { post, requestContext } from "./server.js";
import { clearNotice, setNotice, setStatus } from "./ui.js";
import { renderChat } from "./chat.js";
import { renderToPick, showDraft } from "./draft.js";

export const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const BAD_TLD = /\.(png|jpe?g|gif|svg|webp|css|js)$/i;

/* ---------- runs inside the web page (must be self-contained) ---------- */
function extractPage() {
  const raw = document.body ? document.body.innerText || "" : "";
  const mailtos = Array.from(document.querySelectorAll('a[href^="mailto:" i]'))
    .map((a) => (a.getAttribute("href") || "").replace(/^mailto:/i, "").split("?")[0]);
  return {
    title: document.title || "",
    url: location.href,
    // the whole text is kept; how much of it is sent is decided per request (see fitPage)
    text: raw.slice(0, 1000000),
    truncated: raw.length > 1000000,
    mailtos: mailtos
  };
}

/* ---------- helpers ---------- */
export function emailsIn(s) {
  return (String(s).match(EMAIL_RE) || []).filter((e) => !BAD_TLD.test(e));
}

// Only real addresses count: written as name@domain or behind a mailto link. Disguised ones ("anna [at] uni [dot] fi")
// are left as they are; the model can explain them in the chat, but they never go into To by themselves.
function findEmails(text, mailtos) {
  const out = [];
  const seen = new Set();
  const add = (e) => {
    const t = e.trim();
    const k = t.toLowerCase();
    if (t && !seen.has(k)) { seen.add(k); out.push(t); }
  };
  (mailtos || []).forEach((m) => {
    let d = m;
    try { d = decodeURIComponent(m); } catch (_) { /* keep raw */ }
    emailsIn(d).forEach(add);
  });
  emailsIn(text).forEach(add);
  return out.slice(0, 10);
}

function pageKey(u) {
  try { const x = new URL(u); x.hash = ""; return x.href; } catch (_) { return u; }
}

/* ---------- reading the page ---------- */
export async function loadPage() {
  const token = ++state.loadToken;
  let tab;
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  } catch (e) {
    console.warn("[Page and Mail Assistant]", e);
    setStatus("Couldn't read the current tab. Press ↻ to try again.");
    return;
  }
  if (!tab || tab.id === undefined) { setStatus("No tab is open. Open the web page you want help with."); return; }

  let results;
  try {
    results = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractPage });
  } catch (e) {
    console.warn("[Page and Mail Assistant]", e);
    if (token === state.loadToken) {
      setStatus("This tab can't be read (browser pages, add-on stores and PDFs are blocked). Open the web page itself, then press ↻." +
        (state.page ? " Still using the last page." : ""));
    }
    return;
  }
  if (token !== state.loadToken) return;

  const r = results && results[0] && results[0].result;
  if (!r) { setStatus("This page didn't return any text. Wait for it to finish loading, then press ↻."); return; }
  clearNotice(["page"]);

  const text = (r.text || "").trim();
  const key = pageKey(r.url);
  state.page = { key, url: r.url, title: r.title || r.url, text, emails: findEmails(text, r.mailtos) };

  if (!state.convos.has(key)) {
    state.convos.set(key, newConvo());
  }
  const next = state.convos.get(key);
  const switched = state.convo !== next;
  state.convo = next;

  $("pageTitle").textContent = state.page.title;
  $("emails").textContent = state.page.emails.length
    ? "Emails found: " + state.page.emails.join(", ")
    : "No email address found on the page.";

  state.page.cutAtRead = Boolean(r.truncated);
  showPageStatus();

  if (switched) { renderChat(); showDraft(); } else renderToPick();
}

// "12,345 characters read", plus how much of it is sent while the page is too big (the server works that out)
let statusToken = 0;
export async function showPageStatus() {
  const p = state.page;
  const c = state.convo;
  if (!p || !c) return;
  const token = ++statusToken;
  let status = p.text.length.toLocaleString() + " characters read";
  if (p.cutAtRead) status += " (cut at 1,000,000)";
  let plan = null;
  try { plan = await post("/page-plan", requestContext(c)); } catch (_) { /* no server: the notice says so */ }
  if (token !== statusToken || state.page !== p) return;
  if (plan && plan.limit < p.text.length) {
    status += "; the first " + plan.limit.toLocaleString() + " are used (" +
      (plan.byWindow ? "the model's context window is full" : "max page size in Settings") + ")";
  }
  if (p.text.length < 200) status += ". Very little text: wait for the page to finish loading and press ↻, or open the posting on its own page.";
  setStatus(status);
}

let loadTimer = null;
export function scheduleLoad() {
  clearTimeout(loadTimer);
  loadTimer = setTimeout(loadPage, 300);
}

export function noPageNotice() {
  setNotice("page", "No page is loaded yet. Open the web page you want help with, then press ↻ at the top.");
}

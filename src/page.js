// Reading the open tab: its text and addresses, and loading the right conversation when the tab changes.
import { $, newConvo, state } from "./state.js";
import { pagePlan } from "./prompts.js";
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

// Sites hide addresses from spam bots ("anna [at] uni [dot] de"). Turn the common forms back into real addresses,
// so they show up in "Emails found" and even small models see a normal address.
const AT_WORDS = "at|ät|arobase|@";
const DOT_WORDS = "dot|punkt|point|punto|\\.";
const SEP = "(?:\\s+|-|_)";
const WRAPPED_AT = new RegExp("\\s*[(\\[{<]\\s*(?:" + AT_WORDS + ")\\s*[)\\]}>]\\s*", "gi");
const WRAPPED_DOT = new RegExp("\\s*[(\\[{<]\\s*(?:" + DOT_WORDS + ")\\s*[)\\]}>]\\s*", "gi");
// a bare "at" only counts when a domain spelled with "dot" follows, so "we meet at noon" stays as it is
const SPELLED = new RegExp("([\\w.+]+)" + SEP + "(?:at|ät)" + SEP + "([\\w-]+?(?:" + SEP + "(?:dot|punkt)" + SEP + "[\\w-]+?)+)\\b", "gi");
const SPELLED_DOT = new RegExp(SEP + "(?:dot|punkt)" + SEP, "gi");

// "point at the dot on the map" has the shape of a spelled address; ordinary words in it give it away
const NOT_ADDRESS = /^(the|a|an|on|in|of|to|at|me|us|you|it|this|that|our|your|my|his|her|their|and|or)$/i;

function deobfuscate(text) {
  return text
    .replace(/＠/g, "@")
    .replace(/nospam\.?|removethis\.?/gi, "")
    .replace(WRAPPED_AT, "@")
    .replace(WRAPPED_DOT, ".")
    .replace(SPELLED, (m, user, domain) => {
      const labels = domain.split(SPELLED_DOT);
      if (NOT_ADDRESS.test(user) || labels.some((l) => NOT_ADDRESS.test(l))) return m;
      return user + "@" + labels.join(".");
    });
}

// True when the address is written on the page in some disguise this code doesn't know: its name part and its
// domain appear in order, with only a short gap between them and nothing but "dot" words inside the domain.
// This lets an address the model decoded through, while one it made up is still refused.
export function onPage(addr, text) {
  const at = addr.lastIndexOf("@");
  if (at < 1) return false;
  const pieces = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const user = pieces(addr.slice(0, at));
  const domain = pieces(addr.slice(at + 1));
  if (!user.length || domain.length < 2) return false;
  const glue = "(?:dot|punkt|point|punto)?";
  const re = new RegExp(user.join(glue) + ".{0,10}" + domain.join(glue));
  return re.test(text.toLowerCase().replace(/[^a-z0-9]/g, ""));
}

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

  const text = deobfuscate((r.text || "").trim());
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

// "12,345 characters read", plus how much of it is sent while the page is too big
export function showPageStatus() {
  const p = state.page;
  if (!p || !state.convo) return;
  let status = p.text.length.toLocaleString() + " characters read";
  if (p.cutAtRead) status += " (cut at 1,000,000)";
  const plan = pagePlan(state.convo, "chat");
  if (plan.limit < p.text.length) {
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

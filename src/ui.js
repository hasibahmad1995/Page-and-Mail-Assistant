// Small parts of the screen used everywhere: notices, status lines, busy state, views and confirm clicks.
import { $, state } from "./state.js";
import { friendlyError } from "./server.js";

let noticeKind = null;
export function setNotice(kind, text) {
  noticeKind = kind;
  $("noticeText").textContent = text;
  $("notice").hidden = false;
}

export function clearNotice(kinds) {
  if (!noticeKind || (kinds && !kinds.includes(noticeKind))) return;
  noticeKind = null;
  $("notice").hidden = true;
}

export function showError(e) {
  console.warn("[Page and Mail Assistant]", e);   // technical details stay in DevTools and the server's window
  const f = friendlyError(e);
  setNotice(f.kind, f.text);
  if (f.openSettings) showView("settings");
}

export function setStatus(t) { $("pageStatus").textContent = t; }
export function setDraftStatus(t) { $("draftStatus").textContent = t; }
export function setBusy(b) {
  state.busy = b;
  $("sendBtn").disabled = b;
  $("draftBtn").disabled = b;
  $("clearBtn").disabled = b;
  $("clearMemoryBtn").disabled = b;
  $("clearDraftBtn").disabled = b;
  $("humanizeBtn").disabled = b;
}

export function autoGrow() {
  const el = $("input");
  el.style.height = "auto";
  el.style.height = el.scrollHeight + "px";   // CSS max-height caps it, then it scrolls
}

// first click arms the button, a second click within 3 s confirms
const armTimers = new Map();
export function confirmClick(btn, label) {
  if (armTimers.has(btn)) {
    clearTimeout(armTimers.get(btn));
    armTimers.delete(btn);
    btn.textContent = label;
    return true;
  }
  btn.textContent = "Click again to confirm";
  armTimers.set(btn, setTimeout(() => { armTimers.delete(btn); btn.textContent = label; }, 3000));
  return false;
}

// in-panel confirmation window; resolves true when the user confirms
export function askConfirm(title, text, okLabel) {
  const d = $("confirmDialog");
  $("confirmTitle").textContent = title;
  $("confirmText").textContent = text;
  $("confirmOk").textContent = okLabel;
  d.returnValue = "";
  d.showModal();
  return new Promise((resolve) => d.addEventListener("close", () => resolve(d.returnValue === "ok"), { once: true }));
}

/* ---------- views: the chat, or one full-panel page in its place ---------- */
// Switching only hides and shows parts of this one page, so the chat, the draft and a reply still on its way are kept.
const VIEWS = { chat: null, settings: { title: "Settings", btn: "settingsBtn" }, saved: { title: "Saved info", btn: "aboutBtn" }, help: { title: "Help", btn: "helpBtn" } };

export function showView(name) {
  document.body.dataset.view = name;
  $("viewTitle").textContent = VIEWS[name] ? VIEWS[name].title : "";
  Object.values(VIEWS).forEach((v) => {
    if (!v) return;
    const active = v === VIEWS[name];
    $(v.btn).classList.toggle("active", active);
    $(v.btn).setAttribute("aria-pressed", String(active));
  });
  if (name === "chat") $("input").focus();
}

// a header button opens its page; pressed again, it goes back to the chat
export function toggleView(name) {
  showView(document.body.dataset.view === name ? "chat" : name);
}

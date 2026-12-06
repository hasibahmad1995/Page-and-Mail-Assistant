// Entry point of the side panel: wires the buttons and starts the panel.
import { $, state } from "./state.js";
import { loadPage, scheduleLoad } from "./page.js";
import { autoGrow, clearNotice, setNotice, showView, toggleView } from "./ui.js";
import { clearChat, clearMemory, renderChat } from "./chat.js";
import {
  clearDraft, copyDraft, draftParts, openGmail, openMailApp, renderToPick, scheduleChecks, undoDraft
} from "./draft.js";
import { draftEmail, humanizeDraft, sendMessage } from "./send.js";
import { notRunningNotice, serverRunning } from "./server.js";
import {
  aiReady, deleteProfile, loadSettings, onProfileInput, profileTimer, saveProfile, saveSettings, showOwnModel, showTempBox
} from "./settings.js";
import { addFiles } from "./files.js";

/* ---------- wiring ---------- */
function bind() {
  $("reloadBtn").addEventListener("click", loadPage);
  $("settingsBtn").addEventListener("click", () => toggleView("settings"));
  $("aboutBtn").addEventListener("click", () => toggleView("saved"));
  $("helpBtn").addEventListener("click", () => toggleView("help"));
  $("backBtn").addEventListener("click", () => showView("chat"));
  $("helpSettingsBtn").addEventListener("click", () => showView("settings"));
  $("helpSavedBtn").addEventListener("click", () => showView("saved"));
  $("helpTempBtn").addEventListener("click", () => {
    showView("help");
    $("helpTemp").open = true;
    $("helpTemp").scrollIntoView();
  });
  document.addEventListener("keydown", (ev) => {
    // Esc inside the confirmation window only closes that window
    if (ev.key === "Escape" && !$("confirmDialog").open && document.body.dataset.view !== "chat") showView("chat");
  });
  $("profile").addEventListener("input", onProfileInput);
  $("profile").addEventListener("blur", () => { if (profileTimer) saveProfile(); });
  $("deleteProfileBtn").addEventListener("click", deleteProfile);
  $("noticeClose").addEventListener("click", () => clearNotice());
  $("saveBtn").addEventListener("click", saveSettings);
  $("paid").addEventListener("change", showOwnModel);
  $("preset").addEventListener("change", () => {
    const v = $("preset").value;
    if (v) $("baseUrl").value = v;
    showTempBox();
  });
  $("baseUrl").addEventListener("input", showTempBox);
  $("sendBtn").addEventListener("click", sendMessage);
  $("draftBtn").addEventListener("click", draftEmail);
  $("clearBtn").addEventListener("click", clearChat);
  $("clearMemoryBtn").addEventListener("click", clearMemory);
  $("clearDraftBtn").addEventListener("click", clearDraft);
  $("input").addEventListener("input", autoGrow);
  $("input").addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
      ev.preventDefault();
      sendMessage();
    }
  });
  ["draftTo", "draftSubject", "draftBody"].forEach((id) => {
    $(id).addEventListener("input", () => { if (state.convo) state.convo.draft = draftParts(); });
  });
  $("draftTo").addEventListener("input", renderToPick);
  $("draftBody").addEventListener("input", scheduleChecks);
  $("humanizeBtn").addEventListener("click", humanizeDraft);
  $("undoBtn").addEventListener("click", undoDraft);
  $("addFileBtn").addEventListener("click", () => $("fileInput").click());
  $("fileInput").addEventListener("change", async () => {
    await addFiles($("fileInput").files);
    $("fileInput").value = "";   // so the same file can be picked again
  });
  $("gmailBtn").addEventListener("click", openGmail);
  $("mailtoBtn").addEventListener("click", openMailApp);
  $("copyBtn").addEventListener("click", copyDraft);

  chrome.tabs.onActivated.addListener(scheduleLoad);
  chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
    if (info.status === "complete" && tab.active) scheduleLoad();
  });
}

(async function init() {
  bind();
  renderChat();
  showView("chat");
  await loadSettings();
  // the very first time Help opens by itself; after that, Settings opens until the AI is set up
  let seenHelp = true;
  try { ({ seenHelp } = await chrome.storage.local.get({ seenHelp: false })); } catch (_) { /* treat as seen */ }
  if (!seenHelp) {
    showView("help");
    chrome.storage.local.set({ seenHelp: true }).catch((e) => console.warn("[Page and Mail Assistant]", e));
  } else if (!aiReady(state.settings)) {
    showView("settings");
  }
  await loadPage();
  // the AI logic runs in the local Python server; say at once when it isn't running
  if (!(await serverRunning())) {
    const n = notRunningNotice();
    setNotice(n.kind, n.text);
  }
})();

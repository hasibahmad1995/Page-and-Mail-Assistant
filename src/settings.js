// Settings and saved info, kept in browser storage.
import { DEFAULTS } from "./config.js";
import { $, state } from "./state.js";
import { showPageStatus } from "./page.js";
import { clearNotice, confirmClick } from "./ui.js";
import { showCtxHint, updateMeter } from "./memory.js";
import { renderFiles } from "./files.js";

/* ---------- settings ---------- */
export function isLocal(url) { return /\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|\/|$)/i.test(url || ""); }

export async function loadSettings() {
  const s = await chrome.storage.local.get(DEFAULTS);
  state.settings = { ...DEFAULTS, ...s };
  $("baseUrl").value = state.settings.baseUrl;
  $("apiKey").value = state.settings.apiKey;
  $("model").value = state.settings.model;
  $("ctxWindow").value = state.settings.ctxWindow;
  $("maxPage").value = state.settings.maxPage;
  $("temperature").value = state.settings.temperature;
  showTempBox();
  $("profile").value = state.settings.profile;
  showProfileStatus();
  const { files } = await chrome.storage.local.get({ files: [] });
  state.files = Array.isArray(files) ? files.filter((f) => f && typeof f.text === "string") : [];
  renderFiles();
  showCtxHint();
}

// the temperature box is shown only while the Base URL in the box is a local one
export function showTempBox() {
  $("tempBox").hidden = !isLocal($("baseUrl").value);
}

export async function saveSettings() {
  const baseUrl = $("baseUrl").value.trim();
  if (baseUrl && !/^https?:\/\//i.test(baseUrl)) {
    $("saveStatus").textContent = "The Base URL must start with http:// or https://";
    return;
  }
  const ctxRaw = $("ctxWindow").value.trim();
  if (ctxRaw && !(/^\d+$/.test(ctxRaw) && Number(ctxRaw) >= 1000)) {
    $("saveStatus").textContent = "The context window must be a whole number of tokens, e.g. 16384, or left empty.";
    return;
  }
  const maxRaw = $("maxPage").value.trim();
  if (maxRaw && !(/^\d+$/.test(maxRaw) && Number(maxRaw) >= 1000 && Number(maxRaw) <= 1000000)) {
    $("saveStatus").textContent = "The max page size must be a whole number of characters from 1,000 to 1,000,000, or left empty.";
    return;
  }
  // a hidden box (non-local URL) keeps its value, but the value is not sent (see sent_temperature in server/llm.py)
  const tempRaw = $("temperature").value.trim();
  if (tempRaw && !Number.isFinite(Number(tempRaw))) {
    $("saveStatus").textContent = "The temperature must be a number, e.g. 0.7, or left empty.";
    return;
  }
  const s = { baseUrl: baseUrl, apiKey: $("apiKey").value.trim(), model: $("model").value.trim(), ctxWindow: ctxRaw, maxPage: maxRaw, temperature: tempRaw };
  try {
    await chrome.storage.local.set(s);
  } catch (e) {
    console.warn("[Page and Mail Assistant]", e);
    $("saveStatus").textContent = "Couldn't save the settings. Try again.";
    return;
  }
  state.settings = { ...state.settings, ...s };
  updateMeter();
  showCtxHint();
  renderFiles();
  showPageStatus();
  if (s.baseUrl && s.model) {
    clearNotice(["setup", "request"]);   // the next request shows a new notice if it still fails
    $("saveStatus").textContent = "Saved.";
    setTimeout(() => { $("saveStatus").textContent = ""; }, 2000);
  } else {
    $("saveStatus").textContent = "Saved. Fill in both Base URL and Model ID to start chatting.";
  }
}

/* ---------- saved info: saved automatically, kept until the user deletes it ---------- */
function showProfileStatus() {
  $("profileStatus").textContent = state.settings.profile
    ? "Saved. Used in every chat and email."
    : "Write it once; it's saved and used in every chat and email.";
}

export let profileTimer = null;
export function onProfileInput() {
  state.settings.profile = $("profile").value.trim();   // used right away, even before the save lands
  $("profileStatus").textContent = "Saving...";
  clearTimeout(profileTimer);
  profileTimer = setTimeout(saveProfile, 400);
}

export async function saveProfile() {
  clearTimeout(profileTimer);
  profileTimer = null;
  try {
    await chrome.storage.local.set({ profile: state.settings.profile });
    showProfileStatus();
  } catch (e) {
    console.warn("[Page and Mail Assistant]", e);
    $("profileStatus").textContent = "Couldn't save. Your text is still used until the panel closes; type again to retry.";
  }
}

export function deleteProfile() {
  if (!$("profile").value.trim()) return;
  if (!confirmClick($("deleteProfileBtn"), "Delete")) return;
  $("profile").value = "";
  state.settings.profile = "";
  saveProfile();
}

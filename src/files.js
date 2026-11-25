// Files in saved info (CVs, earlier cover letters, instructions): adding them (the server reads PDF, Word and text)
// and the file list.
import { $, state } from "./state.js";
import { confirmClick } from "./ui.js";
import { ctxWindow } from "./memory.js";
import { renderChecks } from "./draft.js";
import { postFile, ServerError } from "./server.js";

/* ---------- files in saved info: a CV and earlier cover letters; only their text is kept ---------- */
const MAX_FILES = 5;   // e.g. two CVs, two cover letters and an instructions file

function tokensOf(text) { return Math.ceil(text.length / 4); }

export async function addFiles(list) {
  const picked = Array.from(list || []);
  const room = MAX_FILES - state.files.length;
  if (!picked.length) return;
  if (room <= 0) { $("fileStatus").textContent = "You can add up to " + MAX_FILES + " files. Remove one first."; return; }
  $("addFileBtn").disabled = true;   // renderFiles turns it back on
  const errors = [];
  for (const file of picked.slice(0, room)) {
    $("fileStatus").textContent = "Reading " + file.name + "...";
    try {
      const { text } = await postFile(file);
      // a guess from the name; the user can switch it
      const looksCv = /(^|[^a-z])(cv|resume|résumé|lebenslauf)([^a-z]|$)/i.test(file.name);
      const looksLetter = /letter|anschreiben|motivation/i.test(file.name);
      const looksRules = /instruction|guide|rules|style|anweisung|vorgaben|richtlinie/i.test(file.name);
      const hasCv = state.files.some((f) => f.kind === "cv" && f.text.trim());
      const kind = looksRules && !looksCv && !looksLetter ? "instructions"
        : looksCv || (!looksLetter && !hasCv) ? "cv" : "letter";
      state.files.push({ name: file.name, kind, text });
    } catch (e) {
      console.warn("[Page and Mail Assistant]", e);
      errors.push(e instanceof ServerError ? e.info.text : file.name + " couldn't be read. Try saving it again as PDF or .docx.");
    }
  }
  if (picked.length > room) errors.push("Only " + MAX_FILES + " files fit; the rest were left out.");
  await saveFiles(errors.join(" "));
}

async function saveFiles(message) {
  renderFiles();
  renderChecks();
  try {
    await chrome.storage.local.set({ files: state.files });
    $("fileStatus").textContent = message || "";
  } catch (e) {
    console.warn("[Page and Mail Assistant]", e);
    $("fileStatus").textContent = "Couldn't save the files. They are used until the panel closes.";
  }
}

let fileTextTimer = null;
export function renderFiles() {
  const list = $("fileList");
  list.replaceChildren();
  state.files.forEach((f) => {
    const row = document.createElement("div");
    row.className = "fileRow";
    const name = document.createElement("span");
    name.className = "fileName";
    name.textContent = f.name;
    name.title = f.name;
    const kind = document.createElement("select");
    kind.setAttribute("aria-label", "What this file is");
    [["cv", "CV / Resume"], ["letter", "Cover letter"], ["instructions", "Instructions"]].forEach(([v, t]) => {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = t;
      kind.appendChild(o);
    });
    kind.value = f.kind;
    kind.addEventListener("change", () => { f.kind = kind.value; saveFiles(); });
    const size = document.createElement("span");
    size.className = "small";
    size.textContent = "~" + tokensOf(f.text).toLocaleString() + " tokens";
    const view = document.createElement("button");
    view.textContent = "View text";
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      if (!confirmClick(remove, "Remove")) return;
      state.files.splice(state.files.indexOf(f), 1);
      saveFiles();
    });
    const text = document.createElement("textarea");
    text.className = "fileText";
    text.rows = 8;
    text.hidden = true;
    text.value = f.text;
    text.setAttribute("aria-label", "Text read from " + f.name);
    // the text can be corrected by hand when the file was read badly
    text.addEventListener("input", () => {
      f.text = text.value;
      size.textContent = "~" + tokensOf(f.text).toLocaleString() + " tokens";
      clearTimeout(fileTextTimer);
      fileTextTimer = setTimeout(() => chrome.storage.local.set({ files: state.files }).catch((e) => console.warn("[Page and Mail Assistant]", e)), 400);
    });
    view.addEventListener("click", () => {
      text.hidden = !text.hidden;
      view.textContent = text.hidden ? "View text" : "Hide text";
    });
    const top = document.createElement("div");
    top.className = "fileTop";
    top.append(name, kind);
    const actions = document.createElement("div");
    actions.className = "row fileActions";
    actions.append(size, view, remove);
    row.append(top, actions, text);
    list.appendChild(row);
  });
  $("addFileBtn").disabled = state.files.length >= MAX_FILES;
  const total = state.files.reduce((n, f) => n + tokensOf(f.text), 0);
  const win = ctxWindow();
  $("fileSize").textContent = total && win && total > win * 0.4
    ? "These files take about " + Math.round((total / win) * 100) + "% of the assistant's memory before the chat starts."
    : "";
}

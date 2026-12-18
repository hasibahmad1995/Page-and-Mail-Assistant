// The chat on screen: markdown, messages, Forget, Clear chat and Clear memory.
import { $, newConvo, state } from "./state.js";
import { askConfirm } from "./ui.js";
import { updateMeter } from "./memory.js";
import { moveToDraft } from "./draft.js";
import { justWrite, sendAnswers, sendMessage } from "./send.js";

/* ---------- minimal markdown -> DOM nodes (never innerHTML: model output is untrusted) ---------- */
const LIST_RE = /^\s*([-*+]|\d+[.)])\s+/;

function appendInline(parent, text) {
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
    const t = m[0];
    let el;
    if (t[0] === "`") { el = document.createElement("code"); el.textContent = t.slice(1, -1); }
    else if (t.startsWith("**")) { el = document.createElement("strong"); el.textContent = t.slice(2, -2); }
    else { el = document.createElement("em"); el.textContent = t.slice(1, -1); }
    parent.appendChild(el);
    last = m.index + t.length;
  }
  if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
}

function renderMarkdown(src) {
  const frag = document.createDocumentFragment();
  const lines = String(src).replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      i++;   // closing fence
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      code.textContent = buf.join("\n");
      pre.appendChild(code);
      frag.appendChild(pre);
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      const el = document.createElement("h" + Math.min(h[1].length + 2, 6));   // small headings in a narrow panel
      appendInline(el, h[2]);
      frag.appendChild(el);
      i++;
      continue;
    }
    if (LIST_RE.test(line)) {
      const list = document.createElement(/^\s*\d/.test(line) ? "ol" : "ul");
      while (i < lines.length && LIST_RE.test(lines[i])) {
        const li = document.createElement("li");
        appendInline(li, lines[i].replace(LIST_RE, ""));
        list.appendChild(li);
        i++;
      }
      frag.appendChild(list);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const p = document.createElement("p");
    let first = true;
    while (i < lines.length && lines[i].trim() && !/^\s*```/.test(lines[i]) &&
           !/^#{1,6}\s/.test(lines[i]) && !LIST_RE.test(lines[i])) {
      if (!first) p.appendChild(document.createElement("br"));
      appendInline(p, lines[i++]);
      first = false;
    }
    frag.appendChild(p);
  }
  return frag;
}

/* ---------- chat rendering ---------- */
const SUGGESTIONS = [
  "Summarize this job",
  "What skills and experience do they want?",
  "How well do I fit this job, based on my saved info?"
];

function scrollChat() { $("chat").scrollTop = $("chat").scrollHeight; }

// index: the message's place in convo.messages, for the Forget buttons
// ask: paid mode, the message with the assistant's questions before an email; while it is not answered, it shows as
// a form with a "Just write it" button
export function addMessage(role, text, offerDraft, index, ask) {
  const empty = $("chat").querySelector(".empty");
  if (empty) empty.remove();
  const el = document.createElement("div");
  el.className = "msg " + role;
  if (role === "assistant") {
    const open = Boolean(ask && Array.isArray(ask.questions) && !ask.answered);
    el.appendChild(open ? questionForm(ask) : renderMarkdown(text));
    const actions = document.createElement("div");
    actions.className = "msgActions";
    if (open) {
      const write = document.createElement("button");
      write.className = "move";
      write.textContent = "Just write it";
      write.title = "Write the email now, without answering; what is missing is left out";
      write.addEventListener("click", justWrite);
      actions.appendChild(write);
    }
    if (offerDraft) {
      const move = document.createElement("button");
      move.className = "move";
      move.textContent = "Move to draft box";
      move.title = "Put this email into the Email draft box";
      move.addEventListener("click", () => moveToDraft(text, move));
      actions.appendChild(move);
      if (index !== undefined) {
        const discard = document.createElement("button");
        discard.textContent = "Discard";
        discard.title = "Remove this email and your message from the chat and from the assistant's memory";
        discard.addEventListener("click", () => forgetPair(index));
        actions.appendChild(discard);
      }
    }
    const copy = document.createElement("button");
    copy.textContent = "Copy";
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; }
      catch (_) { copy.textContent = "Copy failed"; }
      setTimeout(() => { copy.textContent = "Copy"; }, 1500);
    });
    actions.appendChild(copy);
    if (index !== undefined) {
      const forget = document.createElement("button");
      forget.textContent = "Forget";
      forget.title = "Make the assistant forget this question and its answer";
      forget.addEventListener("click", () => forgetPair(index));
      actions.appendChild(forget);
      if (pairStart(state.convo, index) > 0) {
        const above = document.createElement("button");
        above.textContent = "Forget above";
        above.title = "Make the assistant forget everything above this question";
        above.addEventListener("click", () => forgetAbove(index));
        actions.appendChild(above);
      }
    }
    el.appendChild(actions);
  } else {
    el.textContent = text;
  }
  $("chat").appendChild(el);
  scrollChat();
}

// The questions as a form: each question with its choices (radio buttons) and a text box ("Other" when there are
// choices). Built from DOM nodes with textContent only: the questions are model output.
// ask: the message with the questions; ask.note: the questions the app decided not to ask, shown under them so the
// user can still give those facts; ask.retry: the answers of a send that failed, filled in again (review finding 7,
// 18 Dec 2026: the form came back empty and the user had to type every answer again)
function questionForm(ask) {
  const { questions, note, retry } = ask;
  const form = document.createElement("form");
  form.className = "askForm";
  const intro = document.createElement("p");
  intro.textContent = "Before I write the email, I need a few facts from you. Skip any you don't want to give:";
  form.appendChild(intro);
  const group = "ask" + Date.now();
  const readers = questions.map((q, i) => {
    const box = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = (i + 1) + ". " + q.text;
    box.appendChild(legend);
    // every question can be skipped; "Skip" reads as an empty answer, which answersText sends as "(skipped)"
    const radios = [...(q.choices || []), ""].map((c) => {
      const label = document.createElement("label");
      const r = document.createElement("input");
      r.type = "radio";
      r.name = group + "_" + i;
      r.value = c;
      label.append(r, document.createTextNode(" " + (c || "Skip")));
      box.appendChild(label);
      return r;
    });
    const other = document.createElement("input");
    other.type = "text";
    other.placeholder = (q.choices || []).length ? "Other" : "Your answer";
    // a typed answer and a choice exclude each other
    other.addEventListener("input", () => radios.forEach((r) => { r.checked = false; }));
    radios.forEach((r) => r.addEventListener("change", () => { other.value = ""; }));
    const was = retry ? String(retry[i] || "") : "";
    const picked = radios.find((r) => r.value && r.value === was);
    if (picked) picked.checked = true; else other.value = was;
    box.appendChild(other);
    form.appendChild(box);
    return () => ((radios.find((r) => r.checked) || {}).value || other.value);
  });
  if (note) {
    const p = document.createElement("p");
    p.className = "small";
    p.textContent = note;
    form.appendChild(p);
  }
  const send = document.createElement("button");
  send.type = "submit";
  send.className = "move";
  send.textContent = retry ? "Try again" : "Write email";
  send.title = retry ? "Sending failed: send these answers again" : "Send your answers; a skipped or empty question is left out";
  form.appendChild(send);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    sendAnswers(readers.map((read) => read()), ask);
  });
  return form;
}

function showEmpty(c) {
  const box = document.createElement("div");
  box.className = "empty";
  // say plainly what the model still knows, so a cleared screen is never mistaken for a cleared memory
  let note = "";
  if (c && c.messages.length) {
    note = "Chat cleared from the screen. The assistant still remembers " + c.messages.length +
      " earlier message" + (c.messages.length === 1 ? "" : "s") + ". Press Clear memory to make it forget.";
  } else if (c && c.memoryCleared) {
    note = "Memory cleared. The assistant has forgotten the previous conversation. Your draft and saved info are kept.";
  }
  if (note) {
    const p = document.createElement("p");
    p.className = "emptyNote";
    p.textContent = note;
    box.appendChild(p);
  }
  const h = document.createElement("h2");
  h.textContent = "Ask about this job";
  const chips = document.createElement("div");
  chips.className = "chips";
  SUGGESTIONS.forEach((s) => {
    const b = document.createElement("button");
    b.textContent = s;
    b.addEventListener("click", () => { $("input").value = s; sendMessage(); });
    chips.appendChild(b);
  });
  box.append(h, chips);
  $("chat").appendChild(box);
}

export function showTyping() {
  const el = document.createElement("div");
  el.className = "typing";
  el.setAttribute("aria-label", "Thinking");
  el.append(document.createElement("span"), document.createElement("span"), document.createElement("span"));
  $("chat").appendChild(el);
  scrollChat();
  return el;
}

export function renderChat() {
  $("chat").replaceChildren();
  const c = state.convo;
  const msgs = c ? c.messages.slice(c.shownFrom) : [];
  if (!msgs.length) showEmpty(c);
  msgs.forEach((m, i) => addMessage(m.role, m.content, m.offerDraft, c.shownFrom + i, m.questions ? m : undefined));
  updateMeter();
}

/* ---------- forgetting part of the conversation ---------- */
// a question and its answer go together: an answer kept without its question (or the reverse) confuses the model
function pairStart(c, j) {
  return c && j > 0 && c.messages[j - 1] && c.messages[j - 1].role === "user" ? j - 1 : j;
}

function removeMessages(c, from, to) {
  const gone = c.messages.splice(from, to - from);
  if (gone.some((m) => m.questions)) c.ask = null;   // the questions are forgotten, so nothing waits for answers
  if (c.shownFrom > from) c.shownFrom = Math.max(from, c.shownFrom - gone.length);
  // take the forgotten text off the meter right away (~4 chars per token); the next reply brings the exact count
  const est = Math.ceil(gone.reduce((n, m) => n + m.content.length, 0) / 4);
  if (c.usedTokens != null) {
    c.usedTokens = Math.max(0, c.usedTokens - est);
    c.promptTokens = Math.max(0, c.promptTokens - est);
  }
  if (!c.messages.length) c.memoryCleared = true;
  renderChat();
}

function forgetPair(j) {
  const c = state.convo;
  if (state.busy || !c || !c.messages[j]) return;
  removeMessages(c, pairStart(c, j), j + 1);
}

async function forgetAbove(j) {
  const c = state.convo;
  if (state.busy || !c || !c.messages[j]) return;
  const start = pairStart(c, j);
  if (!start) return;
  const ok = await askConfirm("Forget everything above?",
    "The assistant will forget the " + start + " earlier message" + (start === 1 ? "" : "s") +
    " above this question, including any you cleared from the screen. This question, its answer and newer messages stay. " +
    "Your email draft and saved info are kept. This can't be undone.", "Forget");
  if (!ok || state.busy || state.convo !== c || c.messages.length <= j) return;
  removeMessages(c, 0, start);
}

// clears the screen only; the model still remembers everything
export function clearChat() {
  const c = state.convo;
  if (state.busy || !c || c.shownFrom >= c.messages.length) return;
  c.shownFrom = c.messages.length;
  renderChat();
}

// makes the model forget this page's conversation; the draft and saved info stay
export async function clearMemory() {
  const c = state.convo;
  if (state.busy || !state.page || !c || !c.messages.length) return;
  const ok = await askConfirm("Clear memory?",
    "The assistant will forget this page's conversation, and it will be removed from the screen. " +
    "Your email draft and saved info are kept. This can't be undone.", "Clear memory");
  if (!ok || state.busy || state.convo !== c) return;
  // a fresh object (not mutating the old one) so a late reply can't land in the new conversation
  const fresh = newConvo(c.draft, c.aiBody);
  fresh.memoryCleared = true;
  state.convos.set(state.page.key, fresh);
  state.convo = fresh;
  renderChat();
}

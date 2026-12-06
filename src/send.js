// The three actions that use the AI: a chat message, the Draft email button, and Humanize. The server decides and
// writes (answer or email, the email itself, the rewording); this file sends the request and shows the result.
import { $, state } from "./state.js";
import { noPageNotice } from "./page.js";
import { post, requestContext } from "./server.js";
import { autoGrow, clearNotice, setBusy, setDraftStatus, showError } from "./ui.js";
import { addMessage, renderChat, showTyping } from "./chat.js";
import { recordUsage } from "./memory.js";
import { draftParts, keepAdvice, replaceDraft, showDraft } from "./draft.js";

// The first email of a new kind waits for web research (the very first paid email also researches natural writing,
// at the same time); later ones reuse the saved advice.
const RESEARCH_WAIT = " A new kind of email is researched on the web first, which can take a few minutes.";

export async function sendMessage() {
  const input = $("input");
  const text = input.value.trim();
  if (!text || state.busy) return;
  if (!state.page || !state.convo) { noPageNotice(); return; }
  const convo = state.convo;
  input.value = "";
  autoGrow();
  convo.messages.push({ role: "user", content: text });
  addMessage("user", text);
  setBusy(true);
  const typing = showTyping();
  const slow = slowNote(typing);
  // paid mode: right after the assistant's questions, this message is the answer to them
  const answering = Boolean(state.settings.paid && convo.ask && convo.ask.waiting);
  try {
    const r = await post("/chat", { ...requestContext(convo), text, answering });
    slow.stop();
    typing.remove();
    clearNotice();
    console.debug("[Page and Mail Assistant] reply:", r.kind, "sent by:", r.route);
    if (r.kind === "questions") {
      showQuestions(convo, r.questions, r);
    } else if (r.kind === "email") {
      convo.ask = null;   // the email is written: the next email starts asking from zero
      // the email goes to the draft box; the chat keeps only a short note (the draft is sent as context anyway)
      replaceDraft(convo, r.draft);
      convo.messages.push({ role: "assistant", content: r.note });
      recordUsage(convo, r.usage, r.note + r.draft.body);
      keepAdvice(convo, r);
      if (state.convo === convo) {
        addMessage("assistant", r.note, false, convo.messages.length - 1);
        showDraft();
        $("draftBox").open = true;
        setDraftStatus("Draft ready." + adviceNote(r));
      }
    } else {
      if (convo.ask) convo.ask.waiting = false;
      // An email the model wrote here instead of asking for the email step stays in the chat; the user decides
      // whether it goes to the draft box or is discarded.
      convo.messages.push({ role: "assistant", content: r.text, offerDraft: r.offerDraft });
      recordUsage(convo, r.usage, r.text);
      if (state.convo === convo) addMessage("assistant", r.text, r.offerDraft, convo.messages.length - 1);
    }
  } catch (e) {
    slow.stop();
    typing.remove();
    convo.messages.pop();
    if (state.convo === convo) {
      renderChat();
      input.value = text;
      autoGrow();
    }
    showError(e);
  } finally {
    setBusy(false);
  }
}

// justWrite: the user pressed "Just write it" under the questions: write now and ask nothing
export async function draftEmail(justWrite) {
  if (state.busy) return;
  if (!state.page || !state.convo) { noPageNotice(); return; }
  const convo = state.convo;
  setBusy(true);
  $("draftBox").open = true;
  setDraftStatus("Writing the email..." + (state.settings.paid ? RESEARCH_WAIT : ""));
  try {
    const r = await post("/draft", { ...requestContext(convo), justWrite: justWrite === true });
    clearNotice();
    if (r.questions && r.questions.length) {
      showQuestions(convo, r.questions, r);
      if (state.convo === convo) setDraftStatus("A few questions first: see the chat. Answer there, or press Just write it.");
      return;
    }
    convo.ask = null;
    replaceDraft(convo, r.draft);
    recordUsage(convo, r.usage, convo.draft.body);
    keepAdvice(convo, r);
    if (state.convo === convo) {
      showDraft();
      $("draftBox").open = true;
      setDraftStatus((r.layout === "email"
        ? "Draft ready." + (convo.draft.to ? "" : " Fill in or pick the recipient under To.")
        : "The email came back in an unexpected layout, so the whole reply is in the body. Edit it by hand, or press Draft email again.")
        + adviceNote(r));
    }
  } catch (e) {
    if (state.convo === convo) setDraftStatus("");
    showError(e);
  } finally {
    setBusy(false);
  }
}

// Humanize (free mode only; paid mode hides the button, since its writer already uses web advice on natural
// writing): the server rewrites the draft and keeps the rewrite only if no number, link or address was dropped or added
export async function humanizeDraft() {
  if (state.busy) return;
  if (!state.page || !state.convo) { noPageNotice(); return; }
  const convo = state.convo;
  const before = draftParts();
  if (!before.body.trim()) { $("draftBox").open = true; setDraftStatus("The draft is empty. Write or draft an email first."); return; }
  setBusy(true);
  setDraftStatus("Humanizing...");
  try {
    const r = await post("/humanize", requestContext(convo, before));
    clearNotice();
    if (!r.changed) {
      if (state.convo === convo) setDraftStatus("Nothing changed: the rewrite was the same, or it changed a fact and was not kept.");
      return;
    }
    convo.draft = r.draft;
    convo.undo = { draft: before, result: r.draft, report: r.report };
    if (state.convo === convo) {
      showDraft();
      $("draftBox").open = true;
      setDraftStatus("");
    }
  } catch (e) {
    if (state.convo === convo) setDraftStatus("");
    showError(e);
  } finally {
    setBusy(false);
  }
}

// Paid mode: the assistant asks for facts it is missing before it writes. The questions go into the chat (and
// into the conversation, so the writer later sees them next to the answer), with a "Just write it" button.
function showQuestions(convo, questions, r) {
  const text = "Before I write the email, I need a few facts from you:\n" +
    questions.map((q, i) => (i + 1) + ". " + q).join("\n") + "\n\nAnswer here, or press Just write it.";
  convo.messages.push({ role: "assistant", content: text, questions: true });
  convo.ask = { rounds: ((convo.ask && convo.ask.rounds) || 0) + 1, waiting: true };
  recordUsage(convo, r.usage, text);
  keepAdvice(convo, r);
  if (state.convo === convo) addMessage("assistant", text, false, convo.messages.length - 1, true);
}

export function justWrite() {
  draftEmail(true);
}

// why a reply came without web advice (not set up, or the research failed), and what the paid-mode checks changed
// (hidden instructions cut out, claims you never made removed), after the status text
function adviceNote(r) {
  return (r.adviceNote ? " " + r.adviceNote : "") + (r.safetyNote ? " " + r.safetyNote : "");
}

// after 10 seconds without a reply, a line under the typing dots says why it can take long
function slowNote(typing) {
  let note = null;
  const timer = setTimeout(() => {
    note = document.createElement("div");
    note.className = "small";
    note.textContent = "Still working." + (state.settings.paid ? RESEARCH_WAIT : "");
    typing.after(note);
  }, 10000);
  return { stop() { clearTimeout(timer); if (note) note.remove(); } };
}

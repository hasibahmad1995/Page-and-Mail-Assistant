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
  input.value = "";
  autoGrow();
  await sendText(text, true);
}

// Paid mode: the answers from the question form, sent as the user's message. Only the answers are sent, numbered
// like the questions: the questions are the assistant's words, and the user's message must hold only the user's
// own words (the email agent may quote them as proof).
// ask: the message with the questions, which keeps the answers if sending fails (they are filled in again)
export async function sendAnswers(answers, ask) {
  if (state.busy) return;
  if (!state.page || !state.convo) { noPageNotice(); return; }
  await sendText(answersText(answers), false, ask && { ask, answers });
}

export function answersText(answers) {
  return "My answers:\n" + answers.map((a, i) => (i + 1) + ". " + (String(a || "").trim() || "(skipped)")).join("\n");
}

// fromInput: the text came from the chat box, so it goes back there if the request fails
// form: { ask, answers } when the text is the answers from a question form: if the request fails, the form opens
// again with the answers filled in and a "Try again" button
async function sendText(text, fromInput, form) {
  const convo = state.convo;
  convo.messages.push({ role: "user", content: text });
  // paid mode: right after the assistant's questions, this message is the answer to them, and their form closes
  const answering = Boolean(state.settings.paid && convo.ask && convo.ask.waiting);
  const closed = answering ? closeQuestions(convo) : [];
  if (closed.length) renderChat(); else addMessage("user", text);
  setBusy(true);
  const typing = showTyping();
  const slow = slowNote(typing);
  try {
    const r = await post("/chat", { ...requestContext(convo), text, answering });
    slow.stop();
    typing.remove();
    clearNotice();
    if (form) delete form.ask.retry;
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
    closed.forEach((m) => { m.answered = false; });
    if (form && closed.includes(form.ask)) form.ask.retry = form.answers;
    if (state.convo === convo) {
      renderChat();
      if (fromInput) {
        $("input").value = text;
        autoGrow();
      }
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
      if (state.convo === convo) setDraftStatus("A few questions first: fill in the form in the chat, or press Just write it.");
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
    convo.undo = { draft: before, result: r.draft, report: r.report, aiBody: convo.aiBody };
    convo.draft = r.draft;
    convo.aiBody = r.draft.body;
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

// Paid mode: the assistant asks for facts it is missing before it writes. The questions go into the chat as a form
// (one field per question, with the choices the assistant gave) and into the conversation as text, so the assistant
// later sees them next to the numbered answers. Under the form: "Just write it".
function showQuestions(convo, questions, r) {
  const text = "Before I write the email, I need a few facts from you:\n" +
    questions.map((q, i) => (i + 1) + ". " + q.text + (q.choices && q.choices.length ? " (choices: " + q.choices.join(" / ") + ")" : "")).join("\n") +
    // what the question judge dropped, so the user can still give it (safetyNote: the server's notes)
    (r.safetyNote ? "\n\n" + r.safetyNote : "") +
    "\n\nAnswer in the form, or press Just write it.";
  const m = { role: "assistant", content: text, questions, answered: false, note: r.safetyNote || "" };
  convo.messages.push(m);
  convo.ask = { rounds: ((convo.ask && convo.ask.rounds) || 0) + 1, waiting: true };
  recordUsage(convo, r.usage, text);
  keepAdvice(convo, r);
  if (state.convo === convo) addMessage("assistant", text, false, convo.messages.length - 1, m);
}

// the open question forms of a conversation are closed (they show as plain text from now on); returns them
function closeQuestions(convo) {
  const open = convo.messages.filter((m) => m.questions && !m.answered);
  open.forEach((m) => { m.answered = true; });
  return open;
}

export function justWrite() {
  if (state.busy || !state.convo) return;
  if (closeQuestions(state.convo).length) renderChat();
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

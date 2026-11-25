// The three actions that use the AI: a chat message, the Draft email button, and Humanize. The server decides and
// writes (answer or email, the email itself, the rewording); this file sends the request and shows the result.
import { $, state } from "./state.js";
import { noPageNotice } from "./page.js";
import { post, requestContext } from "./server.js";
import { autoGrow, clearNotice, setBusy, setDraftStatus, showError } from "./ui.js";
import { addMessage, renderChat, showTyping } from "./chat.js";
import { recordUsage } from "./memory.js";
import { draftParts, replaceDraft, showDraft } from "./draft.js";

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
  try {
    const r = await post("/chat", { ...requestContext(convo), text });
    typing.remove();
    clearNotice();
    console.debug("[Page and Mail Assistant] reply:", r.kind, "sent by:", r.route);
    if (r.kind === "email") {
      // the email goes to the draft box; the chat keeps only a short note (the draft is sent as context anyway)
      replaceDraft(convo, r.draft);
      convo.messages.push({ role: "assistant", content: r.note });
      recordUsage(convo, r.usage, r.note + r.draft.body);
      if (state.convo === convo) {
        addMessage("assistant", r.note, false, convo.messages.length - 1);
        showDraft();
        $("draftBox").open = true;
        setDraftStatus("Draft ready.");
      }
    } else {
      // An email the model wrote here instead of asking for the email step stays in the chat; the user decides
      // whether it goes to the draft box or is discarded.
      convo.messages.push({ role: "assistant", content: r.text, offerDraft: r.offerDraft });
      recordUsage(convo, r.usage, r.text);
      if (state.convo === convo) addMessage("assistant", r.text, r.offerDraft, convo.messages.length - 1);
    }
  } catch (e) {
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

export async function draftEmail() {
  if (state.busy) return;
  if (!state.page || !state.convo) { noPageNotice(); return; }
  const convo = state.convo;
  setBusy(true);
  $("draftBox").open = true;
  setDraftStatus("Writing the email...");
  try {
    const r = await post("/draft", requestContext(convo));
    clearNotice();
    replaceDraft(convo, r.draft);
    recordUsage(convo, r.usage, convo.draft.body);
    if (state.convo === convo) {
      showDraft();
      $("draftBox").open = true;
      setDraftStatus(r.layout === "email"
        ? "Draft ready." + (convo.draft.to ? "" : " Fill in or pick the recipient under To.")
        : "The email came back in an unexpected layout, so the whole reply is in the body. Edit it by hand, or press Draft email again.");
    }
  } catch (e) {
    if (state.convo === convo) setDraftStatus("");
    showError(e);
  } finally {
    setBusy(false);
  }
}

// Humanize: the server rewords the draft step by step and reports any number, link or address dropped or added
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
      if (state.convo === convo) setDraftStatus("Nothing to change: no machine-sounding phrases were found to fix.");
      return;
    }
    convo.draft = r.draft;
    convo.undo = { draft: before, result: r.draft, report: r.report };
    if (state.convo === convo) {
      showDraft();
      $("draftBox").open = true;
    }
  } catch (e) {
    if (state.convo === convo) setDraftStatus("");
    showError(e);
  } finally {
    setBusy(false);
  }
}

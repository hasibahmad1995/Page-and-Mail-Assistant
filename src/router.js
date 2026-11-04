// Answer or email: deciding what a chat message asks for, and running the chat and the Draft email button.
import { $, state } from "./state.js";
import { buildMessages, DRAFT_INSTRUCTION } from "./prompts.js";
import { noPageNotice } from "./page.js";
import { ApiError, callLLM } from "./llm.js";
import { autoGrow, clearNotice, setBusy, setDraftStatus, showError } from "./ui.js";
import { addMessage, renderChat, showTyping } from "./chat.js";
import { recordUsage } from "./memory.js";
import { checkedDraft, draftNote, extractEmail, plainEmail, replaceDraft, showDraft } from "./draft.js";

// A message with these words goes straight to the email step (saving the extra request); the email step still
// answers in plain text when the message turns out not to ask for an email. Messages without them go to the model.
const STRONG_VERB = /\b(write|draft|compose|rewrite|re-write|redo|rephrase|reword|revise|edit|polish|improve|shorten|lengthen|translate|reply|respond|schreib\w*|verfass\w*|formulier\w*|übersetz\w*|kürz\w*)\b/i;
const WEAK_VERB = /\b(give me|send|need|want|help me|generate|create|prepare|put together|make me|get me|can i (?:get|have))\b/i;
const MAIL_NOUN = /\b(e-?mails?|mails?|letter|message|note|anschreiben|bewerbung\w*|nachricht|follow[- ]?up|reply)\b(?!\s*address)/i;
const MAIL_OR_IT = /\b(e-?mails?|mails?|letter|message|note|anschreiben|bewerbung\w*|nachricht|follow[- ]?up|reply|it|this|one|draft)\b(?!\s*address)/i;
const WRITE_TO = /\b(write to|to e-?mail|e-?mail (?:him|her|them|the|prof|dr|mr|ms|mrs))\b/i;
const STARTS_WITH_MAIL = /^(an? |the |cold |short )*(e-?mail|mail|cover letter|follow[- ]?up)\b(?!\s*address)/i;
const EDIT_CMD = /^(make|keep|use|add|remove|drop|change|cut|trim|fix|tone|put|mention|say|sign|start|end|sound|less|more|replace|swap|switch|delete|don'?t|do not|without|too)\b|\b(shorter|longer|more formal|less formal|friendlier|in german|in english|auf deutsch|auf englisch)\b/i;
const QUESTION_START = /^(what|whom|who|which|where|when|why|how|is|are|was|were|do|does|did|should|shall|can i|could i|would i|summari[sz]e|list|explain|tell me|compare)\b/i;
const ASKS_ME = /^(can|could|would|will) you\b/i;

function wantsDraft(text, hasDraft) {
  const t = text.trim();
  // "what should I write in my email?" asks about writing; "can you write it?" asks for it
  const question = QUESTION_START.test(t) && !ASKS_ME.test(t) && !/^(can|could) i (get|have)\b/i.test(t);
  if (question) return false;
  if (STRONG_VERB.test(t) && MAIL_OR_IT.test(t)) return true;
  if (WEAK_VERB.test(t) && MAIL_NOUN.test(t)) return true;
  if (WRITE_TO.test(t)) return true;
  if (STARTS_WITH_MAIL.test(t) && !/\?\s*$/.test(t)) return true;
  return hasDraft && EDIT_CMD.test(t) && !/\?\s*$/.test(t);
}

/* ---------- answer or email: the router ---------- */
const WRITE_EMAIL_TOOL = {
  type: "function",
  function: {
    name: "write_email",
    description: "Writes a new email or changes the current email draft. The email is written in a separate step, so do not write it here. " +
      "Use only when the user wants an email written or changed, not for questions about emails or for comments.",
    parameters: { type: "object", properties: {} }
  }
};
const MARKER_RE = /<\s*write_email\b/i;

// The chat request, which either answers or asks for an email. The tool is tried first; when the server refuses it
// (a client error such as "does not support tools") and the same request works without it, the marker is used for
// this model from then on.
async function routeOrAnswer(convo) {
  const key = state.settings.baseUrl + "|" + state.settings.model;
  if (!state.noTools.has(key)) {
    try {
      const r = await callLLM(buildMessages(convo, "chat"), [WRITE_EMAIL_TOOL]);
      return { ...r, writeEmail: r.toolCalls.includes("write_email"), via: "tool" };
    } catch (e) {
      if (!(e instanceof ApiError) || e.status < 400 || e.status >= 500 || e.status === 401 || e.status === 403 || e.status === 429) throw e;
      const r = await callLLM(buildMessages(convo, "marker"));
      state.noTools.add(key);
      return { ...r, writeEmail: MARKER_RE.test(r.content), via: "marker" };
    }
  }
  const r = await callLLM(buildMessages(convo, "marker"));
  return { ...r, writeEmail: MARKER_RE.test(r.content), via: "marker" };
}

// kind "email": the reply of the email step (it may still be a plain answer); "answer": the chat reply.
// route says what sent the message to the email step: "words", "tool" or "marker".
async function chatTurn(convo, text) {
  let route = "words";
  if (!wantsDraft(text, Boolean(convo.draft.body.trim()))) {
    const r = await routeOrAnswer(convo);
    if (!r.writeEmail) return { kind: "answer", reply: r.content, usage: r.usage, route: r.via };
    route = r.via;
  }
  const r = await callLLM(buildMessages(convo, "email"));
  console.debug("[Page and Mail Assistant] email step, sent by:", route);
  return { kind: "email", reply: r.content, usage: r.usage, route };
}

export async function sendMessage() {
  const input = $("input");
  const text = input.value.trim();
  if (!text || state.busy) return;
  if (!state.page || !state.convo) { noPageNotice(); return; }
  const convo = state.convo;
  const page = state.page;
  input.value = "";
  autoGrow();
  convo.messages.push({ role: "user", content: text });
  addMessage("user", text);
  setBusy(true);
  const typing = showTyping();
  try {
    const { kind, reply, usage } = await chatTurn(convo, text);
    typing.remove();
    clearNotice();
    const email = kind === "email" ? extractEmail(reply) : null;
    if (email) {
      // the email goes to the draft box; the chat keeps only a short note (the draft is sent as context anyway)
      replaceDraft(convo, checkedDraft(email, page, convo));
      const note = draftNote(convo, page) + (email.rest ? "\n\n" + email.rest : "");
      convo.messages.push({ role: "assistant", content: note });
      recordUsage(convo, usage, note + email.body);
      if (state.convo === convo) {
        addMessage("assistant", note, false, convo.messages.length - 1);
        showDraft();
        $("draftBox").open = true;
        setDraftStatus("Draft ready.");
      }
    } else {
      // An email the model wrote here instead of asking for the email step stays in the chat; the user decides
      // whether it goes to the draft box or is discarded.
      const shown = reply.replace(/<\/?email>|<\s*write_email\s*\/?>/gi, "").trim();
      const offerDraft = Boolean(extractEmail(shown) || plainEmail(shown));
      convo.messages.push({ role: "assistant", content: shown, offerDraft });
      recordUsage(convo, usage, shown);
      if (state.convo === convo) addMessage("assistant", shown, offerDraft, convo.messages.length - 1);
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
  const page = state.page;
  setBusy(true);
  $("draftBox").open = true;
  setDraftStatus("Writing the email...");
  try {
    const msgs = buildMessages(convo);
    msgs.push({ role: "user", content: DRAFT_INSTRUCTION });
    const { content: reply, usage } = await callLLM(msgs);
    clearNotice();
    const email = extractEmail(reply);
    const loose = email ? null : plainEmail(reply);
    replaceDraft(convo, email
      ? checkedDraft(email, page, convo)
      : checkedDraft({ to: "", subject: "", body: loose ? loose.body : reply.trim() }, page, convo));
    recordUsage(convo, usage, convo.draft.body);
    if (state.convo === convo) {
      showDraft();
      $("draftBox").open = true;
      setDraftStatus(email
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

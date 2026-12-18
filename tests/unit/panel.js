// The panel's own logic, no server or AI needed: Forget, and what a request to the server carries.
const { T, ctx, $ } = require("../harness")(process.argv[2], { noInit: true });
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; if (!ok) console.log("FAIL", name, "\n  got ", JSON.stringify(got), "\n  want", JSON.stringify(want)); };

(async () => {
  // forget (was in unit3.js)
  const mk = () => { const x = T.newConvo(); ["q1", "a1", "q2", "a2", "q3", "a3"].forEach((t, i) => x.messages.push({ role: i % 2 ? "assistant" : "user", content: t })); return x; };
  let x = mk(); T.state.convo = x; T.state.busy = false;
  T.forgetPair(3); eq("forget pair 2", x.messages.map((m) => m.content), ["q1", "a1", "q3", "a3"]);
  x = mk(); T.state.convo = x; x.shownFrom = 4; x.usedTokens = 100; x.promptTokens = 90;
  T.removeMessages(x, 0, 4); eq("forget above keeps shownFrom sane", [x.messages.map((m) => m.content), x.shownFrom, x.usedTokens], [["q3", "a3"], 0, 98]);
  x = mk(); T.state.convo = x; x.shownFrom = 2;
  T.forgetPair(1); eq("forget hidden pair shifts shownFrom", [x.messages.length, x.shownFrom], [4, 0]);
  x = mk(); T.state.convo = x; x.shownFrom = 3;
  T.removeMessages(x, 2, 4); eq("straddling shownFrom", x.shownFrom, 2);
  x = mk(); T.state.convo = x; T.state.busy = true; T.forgetPair(1); eq("busy: nothing forgotten", x.messages.length, 6); T.state.busy = false;
  eq("pairStart", [T.pairStart(x, 1), T.pairStart(x, 0), T.pairStart(x, 5)], [0, 0, 4]);

  // what a request carries: everything the server needs, nothing the panel keeps for itself
  T.state.settings = { baseUrl: "http://localhost:11434/v1", apiKey: "", model: "m", ctxWindow: "8192", maxPage: "", temperature: "", profile: "me" };
  T.state.page = { key: "k", url: "u", title: "t", text: "page", emails: ["a@b.example"], cutAtRead: false };
  T.state.files = [{ name: "cv.pdf", kind: "cv", text: "CV" }];
  const c = T.newConvo({ to: "", subject: "S", body: "B" });
  c.messages.push({ role: "user", content: "q" }, { role: "assistant", content: "a", offerDraft: true });
  const r = T.requestContext(c);
  eq("request: messages without panel-only fields", r.messages, [{ role: "user", content: "q" }, { role: "assistant", content: "a" }]);
  eq("request: window, page, files", [r.ctxWindow, r.page, r.files], [8192, { title: "t", url: "u", text: "page", emails: ["a@b.example"] }, [{ name: "cv.pdf", kind: "cv", text: "CV" }]]);
  eq("request: the conversation's draft", r.draft.subject, "S");
  eq("request: Humanize sends the text boxes", T.requestContext(c, { to: "", subject: "X", body: "Y" }).draft.subject, "X");
  eq("request: settings sent, Context window left to ctxWindow", Object.keys(r.settings).sort(), ["apiKey", "baseUrl", "maxPage", "model", "profile", "temperature"]);

  eq("request: free mode", [r.paid, r.askRounds], [false, 0]);

  // paid mode: the app's own model, so the user's key and model are never sent; the window is the paid one
  T.state.settings = { ...T.state.settings, paid: true, apiKey: "secret" };
  const p = T.requestContext(c);
  eq("paid request: no key or model sent", [p.paid, Object.keys(p.settings).sort(), p.ctxWindow], [true, ["maxPage", "profile"], 128000]);
  eq("ai ready: paid with the current terms, or own model",
    [T.aiReady({ paid: true, paidTerms: T.TERMS_VERSION }), T.aiReady({ paid: true }), T.aiReady({ paid: true, paidTerms: "2020-01-01" }),
     T.aiReady({ baseUrl: "x", model: "m" }), T.aiReady({ baseUrl: "x" })], [true, false, false, true, false]);
  T.state.settings = { ...T.state.settings, paidTerms: T.TERMS_VERSION };
  eq("paid request: carries the accepted terms", T.requestContext(c).termsVersion, T.TERMS_VERSION);

  // paid mode can't be saved without ticking "I agree" under the usage terms
  $("paid").checked = true; $("paidTerms").checked = false; $("saveStatus").textContent = "";
  for (const id of ["baseUrl", "ctxWindow", "maxPage", "temperature", "apiKey", "model"]) $(id).value = "";
  await T.saveSettings();
  eq("save: paid without the terms is refused", [/usage terms/.test($("saveStatus").textContent), T.state.settings.paid], [true, true]);

  // Humanize is free mode only: the button follows the saved setting
  $("paidTerms").checked = true; await T.saveSettings();
  eq("save paid: Humanize hidden", $("humanizeBtn").hidden, true);
  $("paid").checked = false; $("baseUrl").value = "http://localhost:11434/v1"; $("model").value = "m"; await T.saveSettings();
  eq("save free: Humanize shown", $("humanizeBtn").hidden, false);
  T.state.settings = { ...T.state.settings, paid: true };

  // the advice a paid email used: both kinds kept, and a reply without advice clears them
  const k = T.newConvo();
  T.keepAdvice(k, { advice: { items: [] }, naturalAdvice: { items: [] } });
  eq("advice: email and natural kept", Object.keys(k.advice), ["email", "natural"]);
  T.keepAdvice(k, {});
  eq("advice: cleared", k.advice, { email: null, natural: null });

  // paid mode: the questions go into the chat as a form and into the conversation as text, and count as one round
  const q = T.newConvo(); T.state.convo = q;
  q.messages.push({ role: "user", content: "Write a thank-you email" });
  const asked = [{ text: "Which skill fits best?", choices: ["SQL", "Python"] }, { text: "When was the interview?", choices: [] }];
  T.showQuestions(q, asked, {});
  eq("questions: in the conversation", [q.messages[1].questions, q.messages[1].answered, q.messages[1].content.includes("1. Which skill fits best? (choices: SQL / Python)\n2. When was the interview?"), q.ask],
    [asked, false, true, { rounds: 1, waiting: true }]);
  eq("questions: the next request carries the round", T.requestContext(q).askRounds, 1);
  // the answers are sent numbered, without the questions (the assistant's words are never the user's words)
  eq("answers: numbered, a skipped or empty one said", T.answersText(["SQL", "  ", ""]), "My answers:\n1. SQL\n2. (skipped)\n3. (skipped)");
  // Just write it closes the form (it shows as text from now on); nothing happens while a request runs
  T.state.busy = true; T.justWrite(); T.state.busy = false;
  eq("just write it: nothing while busy", q.messages[1].answered, false);
  T.forgetPair(1);
  eq("forgetting the questions stops the waiting", [q.messages.length, q.ask], [0, null]);
  // a question the app decided not to ask is shown under the form, so the user can still give it (11 Dec 2026)
  const nq = T.newConvo(); T.state.convo = nq;
  const dropped = 'Not asked, because the email can do without it: "Which course?" (only adds detail)';
  T.showQuestions(nq, [{ text: "Which days?", choices: [] }], { safetyNote: dropped });
  // (the fake page has no real elements: the form itself is checked by hand in Edge)
  eq("questions: the not-asked note kept for the form and in the text",
    [nq.messages[0].note, nq.messages[0].content.includes(dropped)], [dropped, true]);
  // the AI's text in the draft box is remembered; the rest the user typed, which the server counts as their words
  // (review finding 5, 17 Dec 2026)
  const dz = T.newConvo(); T.state.convo = dz; T.state.busy = false;
  eq("ai text: a new conversation has none", T.requestContext(dz).aiDraft, "");
  T.replaceDraft(dz, { to: "", subject: "S1", body: "AI one." });
  eq("ai text: every AI draft sets it", [dz.aiBody, T.requestContext(dz).aiDraft], ["AI one.", "AI one."]);
  dz.draft = { ...dz.draft, body: "AI one. I typed this." };            // what typing in the box does
  eq("ai text: typing leaves it", T.requestContext(dz).aiDraft, "AI one.");
  T.replaceDraft(dz, { to: "", subject: "S2", body: "AI two." });
  eq("ai text: a replaced draft's ai text is kept for Undo", [dz.aiBody, dz.undo.aiBody], ["AI two.", "AI one."]);
  $("draftTo").value = ""; $("draftSubject").value = "S2"; $("draftBody").value = "AI two.";
  T.undoDraft();
  eq("ai text: Undo brings back the old draft and its ai text", [dz.draft.body, dz.aiBody], ["AI one. I typed this.", "AI one."]);
  T.clearDraft(); T.clearDraft();                                       // the second click confirms
  eq("ai text: New email (was Clear draft) empties it", [dz.draft.body, dz.aiBody], ["", ""]);
  // New email (was Clear draft) starts a fresh email: an open question form is closed and the question count reset (18 Dec 2026)
  T.showQuestions(dz, [{ text: "Which days?", choices: [] }], {});
  T.showQuestions(dz, [{ text: "Which room?", choices: [] }], {});
  eq("clear draft: two rounds of questions counted", T.requestContext(dz).askRounds, 2);
  T.clearDraft(); T.clearDraft();
  eq("clear draft: the forms closed and the count reset, with an empty draft too",
    [dz.messages.filter((m) => m.questions && !m.answered).length, dz.ask, T.requestContext(dz).askRounds], [0, null, 0]);
  // the button is called New email since 18 Dec 2026: after the confirm click its label comes back as New email
  eq("new email: the button label after the confirm click", $("clearDraftBtn").textContent, "New email");
  T.state.settings = { ...T.state.settings, paid: false };

  // server answers
  ctx.fetch = async () => { throw new TypeError("fetch failed"); };
  let e = null;
  try { await T.post("/chat", {}); } catch (err) { e = err; }
  eq("no server: plain notice", [e instanceof T.ServerError, T.friendlyError(e).kind, /start-server\.bat/.test(T.friendlyError(e).text)], [true, "server", true]);
  ctx.fetch = async () => ({ ok: false, status: 502, json: async () => ({ error: { kind: "setup", text: "Your API key wasn't accepted.", openSettings: true } }) });
  e = null;
  try { await T.post("/chat", {}); } catch (err) { e = err; }
  eq("AI error: the server's text, Settings opened", T.friendlyError(e), { kind: "setup", text: "Your API key wasn't accepted.", openSettings: true });
  ctx.fetch = async () => ({ ok: true, status: 200, json: async () => ({ kind: "answer", text: "hi" }) });
  eq("reply passed on", await T.post("/chat", {}), { kind: "answer", text: "hi" });

  // review finding 7 (18 Dec 2026): when sending the form's answers fails, the form opens again with the answers
  // filled in and a "Try again" button; once a send works, they are dropped
  T.state.settings = { ...T.state.settings, paid: true };
  const fa = T.newConvo(); T.state.convo = fa; T.state.busy = false;
  fa.messages.push({ role: "user", content: "Write a thank-you email" });
  T.showQuestions(fa, [{ text: "Which skill?", choices: ["SQL", "Python"] }, { text: "When?", choices: [] }], {});
  const form = fa.messages[1];
  ctx.fetch = async () => { throw new TypeError("fetch failed"); };
  await T.sendAnswers(["SQL", "May 3"], form);
  eq("failed answers: the form is open again, with the answers kept, and no answer message left",
    [form.answered, form.retry, fa.messages.length], [false, ["SQL", "May 3"], 2]);
  const made = [];
  const mkEl = ctx.document.createElement;
  ctx.document.createElement = (t) => { const el = mkEl(t); made.push(el); return el; };
  T.questionForm(form);
  ctx.document.createElement = mkEl;
  eq("failed answers: the choice is picked again, the typed answer is back, the button says Try again",
    [made.filter((el) => el.checked === true).map((el) => el.value), made.filter((el) => el.type === "text").map((el) => el.value),
     made.some((el) => el.textContent === "Try again")], [["SQL"], ["", "May 3"], true]);
  ctx.fetch = async () => ({ ok: true, status: 200, json: async () => ({ kind: "answer", text: "Noted." }) });
  await T.sendAnswers(["SQL", "May 3"], form);
  eq("answers sent: the form closes and the kept answers are dropped", [form.answered, "retry" in form], [true, false]);
  T.state.settings = { ...T.state.settings, paid: false };

  // the token count in the server's reply (camelCase, like every field from the server) feeds the memory bar
  const u = T.newConvo();
  T.recordUsage(u, { promptTokens: 900 }, "x".repeat(40));
  eq("memory bar: server's token count used", [u.promptTokens, u.usedTokens], [900, 910]);

  console.log(`panel: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();

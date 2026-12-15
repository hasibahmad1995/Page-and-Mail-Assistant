const P = [];

P.push(start('Asking for an email in the chat', ['input', 'chat', 'draft'], `
  ${kv('You do', 'type "Write an email to apply", or with a draft: "Make it shorter"')}
  ${kv('You get', 'the email in the draft box, and a short note in the chat')}`));

P.push(`<h1>The chat graph</h1>
<div class="chain">
  <div class="r"><b>route</b> (the AI decides): an answer ${right} <b>answer</b>; write_email ${right} <b>write_email</b></div>
  <div class="arrow draw r">${down(26)}</div>
  <div class="r"><b>write_email</b> ${right} <b>read_email</b> ${right} <b>check_recipient</b></div>
</div>
<p class="r soft" style="margin-top:10px">server/graph.py:77-91</p>`);

P.push(`<h1>How the AI asks for the email step</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>1. the tool</b><span class="what">the AI gets the write_email tool and calls it. route = "tool".</span></div>
  <div class="def r"><b>2. no tool support</b><span class="what">the AI service refuses the tool. Same request without it, with "reply with only &lt;write_email/&gt;". route = "marker". The model is remembered in <span class="m">no_tools</span> while the server runs.</span></div>
</div>`);

P.push(`<h1>write_email</h1>
<p class="r">A second AI request, <span class="m">build_messages(ctx, "email")</span>. Now the system message has the email rules and your cover letters (graph.py:42).</p>
<p class="r" style="margin-top:12px">The rules ask for exactly this layout:</p>
<div class="box r m" style="margin-top:8px">&lt;email&gt;<br>To: anna@uni.fi<br>Subject: Application for ...<br><br>Dear Dr Virtanen, ...<br>&lt;/email&gt;</div>`);

P.push(`<h1>read_email</h1>
${chain(
  step('find <span class="m">&lt;email&gt; ... &lt;/email&gt;</span>', 'extract_email, email_parse.py:23'),
  step('no tags, but a line "Subject:"? take it from there', 'email_parse.py:28-34'),
  step('lines starting "To:" and "Subject:" ' + right + ' to, subject; the rest ' + right + ' body', 'email_parse.py:35-48'),
  step('no email at all? the reply is shown as an answer: the message was not a request after all', 'graph.py:62-65')
)}`);

P.push(`<h1>check_recipient</h1>
<p class="r">checked_draft decides To (see "Finding email addresses").</p>
<p class="r" style="margin-top:10px">The note for the chat (draft_note, email_parse.py:90):</p>
<p class="r" style="margin-top:6px">"I've put the email in the Email draft box above." + "Pick the recipient under To." when several addresses were found and none fits.</p>`);

P.push(`<h1>In the panel</h1>
${chain(
  step('reply <span class="m">kind: "email"</span>', 'send.js:28'),
  step('replaceDraft: the new draft; the old one is kept for Undo', 'draft.js:153'),
  step('only the <b>note</b> goes into convo.messages. The email itself is not in the chat memory; it is sent as the draft with every request', 'send.js:31'),
  step('showDraft, the draft box opens, "Draft ready."', 'send.js:33-37')
)}`);

P.push(`<h1>An email inside an answer</h1>
<p class="r">Sometimes the AI writes an email in a normal answer. The server sets <span class="m">offer_draft</span> when it finds one: an &lt;email&gt; block, or a greeting like "Dear ..." with 3 or more lines.</p>
<div class="rows" style="margin-top:12px;gap:8px">
  ${kv('Move to draft box', 'moveToDraft → <span class="m">/email-from-text</span> → the same reading and recipient check → the draft box. Replacing a draft takes a second click. <span class="soft m">draft.js:8</span>')}
  ${kv('Discard', 'forgets your message and that answer (forgetPair)')}
</div>`);

P.push(prob(`You asked for an email and got a text answer.`,
  `The AI decided it was not a request (route → answer).`,
  `DevTools Console, level Verbose, shows "reply: answer sent by: tool". Start with "Write an email ...", or press Draft email.`));

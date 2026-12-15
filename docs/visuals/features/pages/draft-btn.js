const P = [];

P.push(start('The Draft email button', ['draftbtn', 'draft'], `
  ${kv('You do', 'press Draft email')}
  ${kv('You get', 'a whole email in the draft box. It uses the page, saved info, files and the chat. Nothing is added to the chat.')}`));

P.push(`<h1>In the panel</h1>
${chain(
  step('<b>draftEmail()</b>: busy? stop. No page? a notice', 'send.js:60-62'),
  step('setBusy(true); the draft box opens; "Writing the email..."', 'send.js:64-66'),
  step('<span class="m">post("/draft", requestContext(convo))</span>', 'send.js:68')
)}
<p class="r" style="margin-top:12px">No question to the AI first: the button already says "email". So there is no router here.</p>`);

P.push(`<h1>In the server</h1>
${chain(
  step('<b>write_email</b>: the messages + one more user message:<br>"Write the email now. Use the web page, my saved info, and everything in this chat, including anything I said about its purpose, length or style. Reply with only the &lt;email&gt; block."', 'graph.py:104, DRAFT_INSTRUCTION prompts.py:44'),
  step('<b>read_email</b>: extract_email. Not found? plain_email, or the whole reply into Body; layout "unexpected"', 'graph.py:110'),
  step('<b>check_recipient</b>: checked_draft', 'graph.py:119')
)}`);

P.push(`<h1>Which email it writes</h1>
<p class="r">The email rules tell the AI to pick the purpose from your words, else from the page, and follow its guide:</p>
<div class="rows" style="margin-top:10px;gap:4px">
  ${kv('job', '120-200 words')}
  ${kv('PhD, supervisor', 'under 250 words')}
  ${kv('internship', '120-180 words')}
  ${kv('networking', '75-125 words')}
  ${kv('follow-up', '50-100 words')}
  ${kv('thank-you', '75-150 words')}
</div>
<p class="r" style="margin-top:10px">Your instructions in the chat or saved info win. Language: the page's. <span class="soft m">EMAIL_RULES, prompts.py</span></p>`);

P.push(`<h1>Back in the panel</h1>
${chain(
  step('replaceDraft: an old draft with text is kept for Undo, with the note "This draft replaced your previous one. Press Undo to get it back."', 'draft.js:153, 122'),
  step('showDraft: the boxes are filled', 'draft.js:30'),
  step('"Draft ready." + "Fill in or pick the recipient under To." when To is empty', 'send.js:75-77')
)}`);

P.push(prob(`"The email came back in an unexpected layout, so the whole reply is in the body. Edit it by hand, or press Draft email again."`,
  `The AI used neither the &lt;email&gt; tags nor a "Subject:" line. Small models do this more often.`,
  `Edit the body, press Draft email again, or use a bigger model.`));

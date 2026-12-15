const P = [];

P.push(`<h1>The panel's parts</h1>
${sketch([])}
<p class="r" style="margin-top:14px">Every part is an element in <b>sidepanel.html</b> with an id. The code finds it with <span class="m">$("id")</span> and connects it to a function in <span class="m">bind()</span> (src/sidepanel.js:17).</p>`);

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>element</b><span class="what">one part of the page, made from one HTML tag: <span class="m">&lt;button&gt;</span>, <span class="m">&lt;textarea&gt;</span>, <span class="m">&lt;div&gt;</span>.</span></div>
  <div class="def r"><b>id</b><span class="what">a name no other element has: <span class="m">&lt;button id="sendBtn"&gt;</span>.</span></div>
  <div class="def r"><b>$("sendBtn")</b><span class="what">returns that element. Short for <span class="m">document.getElementById("sendBtn")</span> (src/state.js).</span></div>
  <div class="def r"><b>listener</b><span class="what">"when this happens to this element, run this function": <span class="m">$("sendBtn").addEventListener("click", sendMessage)</span></span></div>
</div>`);

P.push(`<h1>The top</h1>
${sketch(['title', 'reload', 'saved', 'settings', 'help', 'emails'])}
<div class="rows" style="margin-top:12px;gap:6px">
  ${kv('title, status', '<span class="m">pageTitle</span>, <span class="m">pageStatus</span> ← loadPage, showPageStatus (page.js)')}
  ${kv('↻', '<span class="m">reloadBtn</span> → loadPage (page.js)')}
  ${kv('bookmark', '<span class="m">aboutBtn</span> → Saved info: toggleView("saved") (ui.js)')}
  ${kv('gear', '<span class="m">settingsBtn</span> → toggleView("settings")')}
  ${kv('?', '<span class="m">helpBtn</span> → toggleView("help")')}
  ${kv('emails', '<span class="m">emails</span> ← loadPage')}
</div>`);

P.push(`<h1>The email draft box</h1>
${sketch(['to', 'subject', 'body', 'humanize', 'gmail', 'mailapp', 'copy', 'cleardraft'])}
<div class="rows" style="margin-top:12px;gap:5px">
  ${kv('To, Subject, Body', 'typing copies them into this page\'s draft; Body also starts the checks (scheduleChecks)')}
  ${kv('Humanize', '→ humanizeDraft (send.js)')}
  ${kv('Gmail, mail app, Copy', '→ openGmail, openMailApp, copyDraft (draft.js)')}
  ${kv('Clear draft', '→ clearDraft (draft.js)')}
</div>`);

P.push(`<h1>The chat and the input</h1>
${sketch(['chat', 'input', 'send', 'draftbtn', 'clearchat', 'clearmem', 'meter'])}
<div class="rows" style="margin-top:12px;gap:5px">
  ${kv('chat', '← addMessage, renderChat (chat.js)')}
  ${kv('input, ↑', 'Enter or ↑ → sendMessage (send.js)')}
  ${kv('Draft email', '→ draftEmail (send.js)')}
  ${kv('Clear chat, Clear memory', '→ clearChat, clearMemory (chat.js)')}
  ${kv('memory bar', '<span class="m">memMeter</span> ← updateMeter (memory.js)')}
</div>`);

P.push(`<h1>Buttons made by code</h1>
<p class="r">Some buttons are not in sidepanel.html. The code makes them when needed, with <span class="m">document.createElement("button")</span>:</p>
<div class="rows" style="margin-top:12px;gap:8px">
  ${kv('under an answer', 'Copy, Forget, Forget above <span class="soft m">chat.js:89</span>')}
  ${kv('under an email in the chat', 'Move to draft box, Discard')}
  ${kv('under To', 'one button per address found on the page <span class="soft m">draft.js:129</span>')}
  ${kv('under Body', 'one button per machine-sounding phrase <span class="soft m">draft.js:70</span>')}
  ${kv('empty chat', 'the 3 suggestions <span class="soft m">chat.js:143</span>')}
  ${kv('Saved info', 'each file\'s kind, View text, Remove <span class="soft m">files.js:55</span>')}
</div>`);

P.push(`<h1>Settings, Saved info, Help</h1>
<p class="r">They are not separate pages. They are 3 sections inside sidepanel.html: <span class="m">settingsView</span>, <span class="m">savedView</span>, <span class="m">helpView</span>.</p>
${chain(
  step('you click the gear', ''),
  step('showView("settings") sets <span class="m">&lt;body data-view="settings"&gt;</span>', 'src/ui.js:72'),
  step('the CSS shows only that section and hides the chat, the draft and the input', 'sidepanel.html:34-39'),
  step('the back arrow, Esc, or the gear again ' + right + ' showView("chat")', '')
)}
<p class="r" style="margin-top:10px">Nothing is removed, only hidden. So the chat, the draft and a reply on its way are kept.</p>`);

P.push(prob(`A button does nothing.`,
  `Its listener was not set: an error earlier in bind() stopped it, or the id in sidepanel.html and in the code differ.`,
  `Right-click the panel → Inspect → Console. The first red line names the file and line.`));

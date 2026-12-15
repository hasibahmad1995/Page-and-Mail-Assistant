const P = [];

P.push(`<h1>sidepanel.html contains</h1>
<div class="box rows">
  <div class="kv r"><b>HTML:</b><span>the parts of the panel: buttons, boxes, text</span></div>
  <div class="kv r"><b>CSS:</b><span>how they look, lines 6-144</span></div>
  <div class="kv r"><b>Logic:</b><span>none. One line loads the code: <span class="m">src/sidepanel.js</span> (line 354)</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it is the page shown inside the side panel.</p>`);

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:16px">
  <div class="def r"><b>HTML tag</b><span class="what">a marked part of the page. <span class="m">&lt;button&gt;Send&lt;/button&gt;</span> makes a button with the word Send.</span></div>
  <div class="def r"><b>id</b><span class="what">a unique name on one part: <span class="m">&lt;button id="sendBtn"&gt;</span>. The code finds the part by this name: <span class="m">$("sendBtn")</span>.</span></div>
  <div class="def r"><b>CSS</b><span class="what">rules for the look: colours, sizes, what is hidden or shown.</span></div>
</div>`);

P.push(`<h1>The parts, top to bottom</h1>
<div class="rows">
  <div class="kv r"><b>header</b><span>page title, status line, ↻, Saved info, Settings, Help; the "Emails found" line</span></div>
  <div class="kv r"><b>3 views</b><span><span class="m">settingsView</span>, <span class="m">savedView</span>, <span class="m">helpView</span></span></div>
  <div class="kv r"><b>draftBox</b><span>To, Subject, Body, the notes under them, Humanize, Open in Gmail, Open in mail app, Copy, Clear draft</span></div>
  <div class="kv r"><b>chat</b><span>the messages</span></div>
  <div class="kv r"><b>notice</b><span>the error or info line, with ×</span></div>
  <div class="kv r"><b>composer</b><span>text box, Send, Draft email, Clear chat, Clear memory, memory bar</span></div>
  <div class="kv r"><b>confirmDialog</b><span>the "are you sure?" window</span></div>
</div>`);

P.push(`<h1>Which code each part uses</h1>
<div class="rows">
  <div class="kv r"><b>sendBtn, draftBtn, humanizeBtn</b><span>send.js</span></div>
  <div class="kv r"><b>reloadBtn (↻)</b><span>page.js</span></div>
  <div class="kv r"><b>clearBtn, clearMemoryBtn</b><span>chat.js</span></div>
  <div class="kv r"><b>undo, Gmail, mail app, Copy, Clear draft</b><span>draft.js</span></div>
  <div class="kv r"><b>saveBtn, profile</b><span>settings.js</span></div>
  <div class="kv r"><b>addFileBtn</b><span>files.js</span></div>
  <div class="kv r"><b>memMeter</b><span>memory.js</span></div>
  <div class="kv r"><b>notice, views</b><span>ui.js</span></div>
</div>
<p class="r soft" style="margin-top:14px">All of them are connected to their code in one place: <span class="m">bind()</span> in sidepanel.js.</p>`);

P.push(`<h1>One page, four views</h1>
<p class="r">The panel is one page. Chat, Settings, Saved info and Help are parts of it.</p>
<p class="r" style="margin-top:12px">The <span class="m">body</span> tag carries <span class="m">data-view="chat"</span> (or settings, saved, help).</p>
<p class="r" style="margin-top:12px">CSS lines 34-39 show only the parts that match that value and hide the rest.</p>
<p class="r" style="margin-top:12px">Switching views only hides and shows. So the chat, the draft and a reply on its way are kept.</p>
<p class="r soft" style="margin-top:12px"><span class="m">showView</span> in ui.js changes the value.</p>`);

P.push(prob(`One button does nothing. The console shows "Cannot read properties of null (reading 'addEventListener')".`,
  `The code looked for an id that is not in this file. A part was renamed or removed here, but not in sidepanel.js.`,
  `The id in this file and the same id in <span class="m">bind()</span> in sidepanel.js. They must match exactly. Right-click the panel → Inspect → Console shows the error.`));

P.push(prob(`The panel is blank, or nothing reacts at all.`,
  `The code did not load: the path on line 354 is wrong, or the first file has an error.`,
  `Line 354: <span class="m">&lt;script type="module" src="src/sidepanel.js"&gt;</span>. Then the console.`));

const P = [];

P.push(`<h1>src/sidepanel.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>2: <span class="m">bind</span> and <span class="m">init</span></span></div>
  <div class="kv r"><b>Variables:</b><span>none at the top of the file</span></div>
  <div class="kv r"><b>Imports:</b><span>33 functions and values from 9 files</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it is the first code that runs when the panel opens. It connects every button to its function and starts the panel.</p>`);

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:16px">
  <div class="def r"><b>Event</b><span class="what">something that happens on the page: a click, a key press, typing.</span></div>
  <div class="def r"><b>Event listener</b><span class="what">a rule "when this event happens here, run this function".<br><span class="m">$("sendBtn").addEventListener("click", sendMessage)</span><br>= when sendBtn is clicked, run sendMessage.</span></div>
</div>`);

P.push(`<h1>bind(): connecting the parts</h1>
<p class="r">bind() sets 37 listeners. The main ones:</p>
<div class="rows" style="margin-top:10px">
  <div class="kv r"><b>buttons</b><span>Send, Draft email, Humanize, Clear chat, Clear memory, Clear draft, Undo, Gmail, mail app, Copy, Save, add file, ↻</span></div>
  <div class="kv r"><b>Enter key</b><span>in the text box: runs sendMessage. Shift+Enter makes a new line instead.</span></div>
  <div class="kv r"><b>typing in the draft</b><span>copies To, Subject and Body into the current chat's draft at every key</span></div>
  <div class="kv r"><b>Esc</b><span>back to the chat from Settings, Saved info or Help</span></div>
</div>
<p class="r soft" style="margin-top:12px">Lines 17-77.</p>`);

P.push(`<h1>Following the tabs</h1>
<p class="r">Two listeners are for Edge's tabs, not for the panel:</p>
<div class="rows" style="margin-top:12px">
  <div class="def r"><span class="m">chrome.tabs.onActivated</span><span class="what">you switch to another tab ${right} <span class="m">scheduleLoad</span></span></div>
  <div class="def r"><span class="m">chrome.tabs.onUpdated</span><span class="what">a tab changed. Only when it finished loading <b>and</b> is the tab you look at ${right} <span class="m">scheduleLoad</span></span></div>
</div>
<p class="r" style="margin-top:14px">scheduleLoad (page.js) reads that tab's page 300 ms later. So the panel always works on the tab in front of you.</p>
<p class="r soft" style="margin-top:8px">Lines 73-76.</p>`);

P.push(`<h1>init(): starting the panel</h1>
<div class="chain">
  <div class="r">1. bind() <span class="soft">connect everything</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">2. draw the empty chat, show the chat view</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">3. load the saved settings from Edge's storage</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="fork">
    <div class="r">very first start? ${right} open Help</div>
    <div class="r">no Base URL or Model ID? ${right} open Settings</div>
  </div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">4. read the current page</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">5. ask the server <span class="m">/health</span>. No answer? ${right} notice</div>
</div>
<p class="r soft" style="margin-top:10px"><span class="m">(async function init() {...})()</span>: a function that runs once, right when the file loads.</p>`);

P.push(prob(`Every button is dead.`,
  `An error early in bind() stopped it, so the listeners after it were never set. Usually an id that is missing in sidepanel.html.`,
  `Right-click the panel → Inspect → Console. The first red line names the file and line.`));

P.push(prob(`On opening: "The assistant's local server isn't running. Double-click start-server.bat ..."`,
  `Step 5 asked <span class="m">/health</span> and nothing answered at 127.0.0.1:8765.`,
  `Start start-server.bat and keep its window open.`));

P.push(prob(`Settings opens every time you open the panel.`,
  `Base URL or Model ID is empty in the saved settings.`,
  `Fill both in Settings and press Save.`));

P.push(prob(`You switch tabs, but the panel still shows the old page.`,
  `The tab listeners did not fire, or reading the new tab failed. The status line under the title says which.`,
  `Press ↻ to read the page by hand. Code: lines 73-76 here, and loadPage in page.js.`));

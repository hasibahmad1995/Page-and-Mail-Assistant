const P = [];

P.push(`<h1>src/state.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>2: <span class="m">$</span> and <span class="m">newConvo</span></span></div>
  <div class="kv r"><b>Variables:</b><span>1: <span class="m">state</span></span></div>
  <div class="kv r"><b>Imports:</b><span><span class="m">DEFAULTS</span> from config.js</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it holds the data every other panel file shares, while the panel is open.</p>`);

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:16px">
  <div class="def r"><b>Object</b><span class="what">a group of named values: <span class="m">{ busy: false, page: null }</span>. Read one with a dot: <span class="m">state.busy</span>.</span></div>
  <div class="def r"><b>Map</b><span class="what">a lookup table: give it a key, get back the value stored under that key.</span></div>
  <div class="def r"><b>null</b><span class="what">"nothing here yet".</span></div>
</div>`);

P.push(`<h1>What state holds</h1>
<div class="rows">
  <div class="kv r"><b>settings</b><span>Base URL, API key, model, window, max page, temperature, saved info</span></div>
  <div class="kv r"><b>files</b><span>your CVs, letters and instruction files: name, kind, text</span></div>
  <div class="kv r"><b>ollamaCtx</b><span>the window size Ollama really uses for the model</span></div>
  <div class="kv r"><b>page</b><span>the current page: key, url, title, text, emails</span></div>
  <div class="kv r"><b>convo</b><span>the current page's conversation</span></div>
  <div class="kv r"><b>convos</b><span>a Map: page key → that page's conversation</span></div>
  <div class="kv r"><b>busy</b><span>true while a request waits for its reply</span></div>
  <div class="kv r"><b>loadToken</b><span>a counter, so only the newest page read counts</span></div>
</div>`);

P.push(`<h1>One conversation</h1>
<p class="r"><span class="m">newConvo()</span> makes a new, empty conversation:</p>
<div class="rows" style="margin-top:12px">
  <div class="kv r"><b>messages</b><span>the chat that is sent to the AI with every request</span></div>
  <div class="kv r"><b>shownFrom</b><span>which message is the first one shown on screen</span></div>
  <div class="kv r"><b>draft</b><span>To, Subject, Body of this page's email</span></div>
  <div class="kv r"><b>promptTokens, usedTokens</b><span>numbers for the memory bar</span></div>
  <div class="kv r"><b>undo</b><span>the draft from before Humanize or a replacement</span></div>
</div>
<p class="r soft" style="margin-top:12px">chat.js later adds one more field when needed: <span class="m">memoryCleared</span>.</p>`);

P.push(`<h1>$: finding a part of the panel</h1>
<p class="r"><span class="m">$("sendBtn")</span> returns the part of sidepanel.html whose id is sendBtn.</p>
<p class="r" style="margin-top:12px">It is a short name for the browser's <span class="m">document.getElementById</span>.</p>
<p class="r" style="margin-top:12px">If no part has that id, it returns null.</p>`);

P.push(prob(`You close the panel. The chats are gone when you open it again.`,
  `state lives only in memory while the panel is open. Only settings, saved info and files are written to Edge's storage (settings.js, files.js).`,
  `This is how it works now, not a bug. Saving chats would need storage code that does not exist yet.`));

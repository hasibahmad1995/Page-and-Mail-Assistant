const P = [];

P.push(`<h1>src/settings.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>8: isLocal, loadSettings, showTempBox, saveSettings, showProfileStatus, onProfileInput, saveProfile, deleteProfile</span></div>
  <div class="kv r"><b>Variables:</b><span>1: profileTimer</span></div>
  <div class="kv r"><b>Imports:</b><span>from config, state, page, ui, memory, files</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> the Settings page and the Saved info text: loading, checking and saving them.</p>`);

P.push(`<h1>Where settings are kept</h1>
<p class="r"><span class="m">chrome.storage.local</span>: the extension's own storage inside Edge, on this computer.</p>
<p class="r" style="margin-top:12px">It stays when you close the panel or restart Edge. It is deleted when the extension is removed.</p>
<p class="r" style="margin-top:12px">The API key is stored there as you typed it. It is sent only to the local server, with each request.</p>`);

P.push(`<h1>loadSettings(): when the panel opens</h1>
<div class="chain">
  <div class="r">read the settings from storage <span class="soft">(DEFAULTS for anything not saved)</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">fill the boxes in Settings and Saved info</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">read the files list, draw it</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">show the hint under the window box</div>
</div>`);

P.push(`<h1>saveSettings(): the checks</h1>
<p class="r">The first check that fails shows its message, and nothing is saved:</p>
<div class="rows" style="margin-top:12px">
  <div class="kv r"><b>Base URL</b><span>must start with http:// or https://</span></div>
  <div class="kv r"><b>window</b><span>a whole number, 1,000 or more, or empty</span></div>
  <div class="kv r"><b>max page</b><span>a whole number from 1,000 to 1,000,000, or empty</span></div>
  <div class="kv r"><b>temperature</b><span>a number, or empty</span></div>
</div>
<p class="r" style="margin-top:12px">All good: save, update the memory bar, the hint, the files list and the page status, then show "Saved."</p>`);

P.push(`<h1>isLocal(): is the AI on this computer?</h1>
<p class="r">True when the Base URL's computer name is <span class="m">localhost</span>, <span class="m">127.0.0.1</span>, <span class="m">0.0.0.0</span> or <span class="m">[::1]</span>. All four mean "this computer".</p>
<p class="r" style="margin-top:12px">The Temperature box is shown only then. The server also sends a temperature only to a local AI: online models may refuse values they do not expect.</p>`);

P.push(`<h1>Saved info saves itself</h1>
<div class="chain">
  <div class="r">you type in Saved info</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">used at once by the next request, even before it is saved</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">"Saving..." then saved 400 ms after you stop typing, or when you leave the box</div>
</div>
<p class="r" style="margin-top:12px">Delete empties it. It needs a second click.</p>`);

P.push(prob(`"The Base URL must start with http:// or https://"`,
  `The address was typed without its start, for example <span class="m">localhost:11434/v1</span>.`,
  `Type it in full: <span class="m">http://localhost:11434/v1</span>.`));

P.push(prob(`"Couldn't save the settings. Try again."`,
  `Edge's storage refused to write.`,
  `Right-click the panel → Inspect → Console for the reason.`));

P.push(prob(`There is no Temperature box.`,
  `The Base URL is not local. The box only shows for an AI on this computer.`,
  `This is on purpose. See isLocal.`));

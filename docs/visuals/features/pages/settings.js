const P = [];

P.push(start('Settings', ['settings'], `
  <p class="r">Provider preset, Base URL, API key, Model ID, Context window, Max page size, Temperature (local models only), Save.</p>
  <p class="r soft">src/settings.js</p>`));

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>Base URL</b><span class="what">the address of the AI service, e.g. <span class="m">http://localhost:11434/v1</span> for Ollama.</span></div>
  <div class="def r"><b>chrome.storage.local</b><span class="what">Edge's storage for this extension, on this computer. It stays after Edge closes and is deleted when the extension is removed.</span></div>
</div>`);

P.push(`<h1>Loading</h1>
${chain(
  step('at start: <b>loadSettings()</b>', 'settings.js:12'),
  step('<span class="m">chrome.storage.local.get(DEFAULTS)</span>: saved values, or the defaults for anything not saved', 'settings.js:13'),
  step('into <span class="m">state.settings</span> and into the boxes', 'settings.js:14-20'),
  step('then saved info and files', 'settings.js:22-26')
)}`);

P.push(`<h1>Preset and temperature</h1>
${chain(
  step('you pick a preset, e.g. "Ollama (local)"', ''),
  step('the Base URL box gets its address', 'sidepanel.js:39-43'),
  step('showTempBox: the temperature box shows only if the Base URL is on this computer (localhost, 127.0.0.1, ...)', 'settings.js:31'),
  step('typing in Base URL runs the same check', 'sidepanel.js:44')
)}
<p class="r soft" style="margin-top:10px">Online services refuse some temperature values, so they never get one.</p>`);

P.push(`<h1>Save</h1>
${chain(
  step('<b>saveSettings()</b> checks each box. A problem ' + right + ' a message next to Save, and stop', 'settings.js:35-56'),
  step('<span class="m">chrome.storage.local.set(s)</span>', 'settings.js:59'),
  step('state.settings updated; the memory bar, hints, files and status are redrawn', 'settings.js:65-69'),
  step('"Saved." or "Saved. Fill in both Base URL and Model ID to start chatting."', 'settings.js:70-77')
)}`);

P.push(`<h1>Where they are used</h1>
<p class="r">Every request carries the settings. The server uses them for that one request: ChatOpenAI with your Base URL, key and model (llm.py:65).</p>
<p class="r" style="margin-top:10px">The server stores nothing. An empty key is sent as the placeholder "no-key", and that header is removed before the request leaves (llm.py:46-51).</p>`);

P.push(prob(`"The Base URL must start with http:// or https://"`,
  `The address was typed without its start.`,
  `Pick a preset, or add http:// (local) or https:// (online).`));

P.push(prob(`"The context window must be a whole number of tokens, e.g. 16384, or left empty."`,
  `The box has a dot, a comma, or a number under 1000.`,
  `Type digits only, e.g. 16384, or leave it empty.`));

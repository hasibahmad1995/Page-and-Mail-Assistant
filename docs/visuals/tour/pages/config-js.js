const P = [];

P.push(`<h1>src/config.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>none</span></div>
  <div class="kv r"><b>Variables:</b><span>2: <span class="m">DEFAULTS</span> and <span class="m">SERVER_URL</span></span></div>
  <div class="kv r"><b>Imports:</b><span>none</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> two fixed values the rest of the panel uses.</p>`);

P.push(`<h1>The two values</h1>
<div class="rows" style="gap:18px">
  <div class="def r"><b>DEFAULTS</b><span class="what">the settings when nothing is saved yet: baseUrl, apiKey, model, ctxWindow, maxPage, temperature, profile, all empty.<br><span class="soft">Used by state.js, and by settings.js: Edge's storage returns these values for anything not saved yet.</span></span></div>
  <div class="def r"><b>SERVER_URL</b><span class="what"><span class="m">"http://127.0.0.1:8765"</span>: where the Python server listens.<br><span class="soft">Used by server.js for every request.</span></span></div>
</div>`);

P.push(prob(`You want the server on another port.`,
  `The port 8765 is written in two places: here, and in start-server.bat.`,
  `Change both to the same number, then restart start-server.bat and reload the extension.`));

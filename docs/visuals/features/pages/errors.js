const P = [];

P.push(start('When something fails', ['notice'], `
  <p class="r">A notice above the input says what went wrong, in plain words, with × to close.</p>
  <p class="r">The technical details go to DevTools and to the server's window.</p>`));

P.push(`<h1>In the server</h1>
${chain(
  step('the AI request fails', ''),
  step('call_llm raises <span class="m">LlmError</span> with a code (timeout, network, ...) or the HTTP status', 'llm.py:80-95'),
  step('FastAPI hands it to <b>llm_failed</b>', 'main.py:38-42'),
  step('friendly_error turns it into <span class="m">{ kind, text, openSettings }</span>', 'llm.py:116'),
  step('reply: <span class="m">{"error": {...}}</span> with status 502 (400 when Settings are empty)', '')
)}`);

P.push(`<h1>In the panel</h1>
${chain(
  step('send() in server.js: status not ok ' + right + ' throw ServerError(data.error)', 'server.js:42-45'),
  step('nothing answers at 127.0.0.1:8765 ' + right + ' ServerError("The assistant\'s local server isn\'t running ...")', 'server.js:37-40'),
  step('the action\'s <span class="m">catch</span> calls showError', 'e.g. send.js:46-54'),
  step('setNotice(kind, text): the notice appears', 'ui.js:6'),
  step('openSettings? ' + right + ' Settings opens', 'ui.js:18-23')
)}`);

P.push(`<h1>Some notices</h1>
<div class="rows" style="gap:8px">
  ${kv('401', '"Your API key wasn\'t accepted. Paste a valid key in Settings and press Save."')}
  ${kv('429', '"The provider is limiting requests right now ... Wait a minute and try again."')}
  ${kv('network, local', '"Can\'t reach Ollama. Make sure Ollama is running ..."')}
  ${kv('timeout', '"The model took more than 3 minutes to answer. ..."')}
  ${kv('too long', '"The page and chat are too long for this model. ..."')}
</div>
<p class="r soft" style="margin-top:8px">All of them: friendly_error, llm.py:116-166</p>`);

P.push(`<h1>Kinds of notices</h1>
<p class="r">Each notice has a kind: setup, request, server or page.</p>
<p class="r" style="margin-top:10px"><span class="m">clearNotice(kinds)</span> (ui.js:12) closes a notice only if it is of a listed kind.</p>
<p class="r" style="margin-top:10px">Example: a page read clears only a "page" notice; Save clears "setup" and "request". So a notice about something else stays.</p>`);

P.push(`<h1>Web pages are refused</h1>
<p class="r">A web page open in Edge could also send requests to 127.0.0.1:8765.</p>
<p class="r" style="margin-top:10px">Edge adds an <span class="m">Origin</span> header naming who sends. The middleware only_the_extension (main.py:30) refuses anything not from <span class="m">chrome-extension://</span>: status 403, "Only the extension may use this server."</p>`);

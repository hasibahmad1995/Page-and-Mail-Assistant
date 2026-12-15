const P = [];

P.push(`<h1>src/server.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>1: <span class="m">ServerError</span></span></div>
  <div class="kv r"><b>Functions:</b><span>7: requestContext, send, post, postFile, serverRunning, friendlyError, notRunningNotice</span></div>
  <div class="kv r"><b>Variables:</b><span>1: <span class="m">NOT_RUNNING</span>, the "server isn't running" message</span></div>
  <div class="kv r"><b>Imports:</b><span>SERVER_URL (config.js), state, ctxWindow and applyOllamaContext (memory.js)</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it is the only panel file that talks to the Python server.</p>`);

P.push(`<h1>requestContext(): what every request carries</h1>
<div class="rows">
  <div class="kv r"><b>settings</b><span>baseUrl, apiKey, model, temperature, maxPage, profile (your saved info)</span></div>
  <div class="kv r"><b>ctxWindow</b><span>the model's window in tokens, 0 if unknown</span></div>
  <div class="kv r"><b>page</b><span>title, url, text, emails</span></div>
  <div class="kv r"><b>messages</b><span>the chat: role and content of each message</span></div>
  <div class="kv r"><b>draft</b><span>To, Subject, Body</span></div>
  <div class="kv r"><b>files</b><span>name, kind and text of each file</span></div>
</div>
<p class="r" style="margin-top:14px"><b>Why everything, every time:</b> the server keeps nothing between requests. What it is not sent, it does not know.</p>`);

P.push(`<h1>send(): one request, three outcomes</h1>
<p class="r"><span class="m">fetch</span> is the browser's function that sends a request and waits for the reply. Every reply has a <b>status</b> number: 200 means OK; 400 and up means a problem.</p>
<div class="chain" style="margin-top:12px">
  <div class="r"><span class="m">fetch(SERVER_URL + path)</span></div>
  <div class="arrow draw r">${down(32)}</div>
  <div class="fork">
    <div class="r">nothing answered ${right} error: NOT_RUNNING</div>
    <div class="r">status not OK ${right} error with the server's own message</div>
    <div class="r">OK ${right} return the reply's data</div>
  </div>
</div>
<p class="r" style="margin-top:12px">An OK reply may also carry <span class="m">ollamaCtx</span> (Ollama's real window). It is passed to memory.js.</p>`);

P.push(`<h1>The small helpers</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><span class="m">post(path, body)</span><span class="what">send() with method POST and the body as JSON text. Used for /chat, /draft, /humanize, /check, /email-from-text, /page-plan.</span></div>
  <div class="def r"><span class="m">postFile(file)</span><span class="what">sends a file as an upload to /files/read.</span></div>
  <div class="def r"><span class="m">serverRunning()</span><span class="what">asks /health. true if the server answers OK.</span></div>
  <div class="def r"><span class="m">friendlyError(e)</span><span class="what">a ServerError gives its own text. Anything else becomes "Something went wrong. Try again."</span></div>
</div>`);

P.push(`<h1>ServerError: a class</h1>
<p class="r">A <b>class</b> is a template that defines one type of object.</p>
<p class="r" style="margin-top:12px"><span class="m">class ServerError extends Error</span>: a ServerError is an ordinary error, plus one field, <span class="m">info</span> = { kind, text, openSettings }.</p>
<p class="r" style="margin-top:12px">So the code that catches it knows which notice to show, and whether to open Settings.</p>`);

P.push(prob(`"The assistant's local server isn't running. Double-click start-server.bat ..."`,
  `fetch got no answer at all from 127.0.0.1:8765.`,
  `Is the black server window open? If it is, read it: it may have stopped with an error.`));

P.push(prob(`"The local server had a problem (500). Its window shows the details."`,
  `The server answered, but its own Python code crashed on this request.`,
  `The server window. The last lines (the "traceback") name the Python file and line.`));

P.push(prob(`"Something went wrong. Try again."`,
  `An error that is not a ServerError: usually a bug in the panel's own code.`,
  `Right-click the panel → Inspect → Console. Look for the line starting with [Page and Mail Assistant].`));

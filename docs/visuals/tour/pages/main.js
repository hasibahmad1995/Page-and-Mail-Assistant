const P = [];

P.push(`<h1>server/main.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>11: only_the_extension, llm_failed, ollama_context, and 8 endpoints</span></div>
  <div class="kv r"><b>Variables:</b><span>2: <span class="m">app</span> (the server), EXTENSION_ORIGIN</span></div>
  <div class="kv r"><b>Imports:</b><span>FastAPI, and from llm, checks, email_parse, files, graph, humanize, models, ollama, prompts</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it is the server's front door. Every request arrives here and is passed to the right code.</p>`);

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>FastAPI</b><span class="what">a Python library for building a web server. <span class="m">app = FastAPI(...)</span> creates it.</span></div>
  <div class="def r"><b>Endpoint</b><span class="what">one address on the server and the function that answers it.</span></div>
  <div class="def r"><b>@app.post("/chat")</b><span class="what">a <b>decorator</b>: a line above a function that registers it. Here: "POST requests to /chat run the function below".</span></div>
  <div class="def r"><b>async / await</b><span class="what">the function can wait for something slow (the AI) while the server keeps answering other requests.</span></div>
</div>`);

P.push(`<h1>The 8 endpoints</h1>
<div class="rows">
  <div class="kv r"><b>GET /health</b><span>replies <span class="m">{"ok": true}</span></span></div>
  <div class="kv r"><b>POST /chat</b><span>runs <span class="m">chat_flow</span> (graph.py)</span></div>
  <div class="kv r"><b>POST /draft</b><span>runs <span class="m">draft_flow</span></span></div>
  <div class="kv r"><b>POST /humanize</b><span>runs <span class="m">humanize_flow</span></span></div>
  <div class="kv r"><b>POST /check</b><span>machine phrases + old-letter words</span></div>
  <div class="kv r"><b>POST /email-from-text</b><span>takes an email out of a chat reply, checks To</span></div>
  <div class="kv r"><b>POST /page-plan</b><span>how much of the page fits</span></div>
  <div class="kv r"><b>POST /files/read</b><span>text from a PDF, Word or text file</span></div>
</div>
<p class="r soft" style="margin-top:10px">Only the first three POSTs call the AI.</p>`);

P.push(`<h1>How a request arrives</h1>
<div class="chain">
  <div class="r">the panel sends JSON</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">the guard checks where it comes from <span class="soft">(next page)</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">FastAPI checks the JSON against a model from models.py, for example <span class="m">ChatRequest</span>. Wrong shape ${right} status 422, the function never runs.</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">the endpoint function runs</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">its reply model is turned back into JSON</div>
</div>`);

P.push(`<h1>The guard: only the extension</h1>
<p class="r">A browser adds an <b>Origin</b> to each request: the address of whatever sent it. A web page's request carries <span class="m">https://some-site...</span>. The extension's carries <span class="m">chrome-extension://...</span>.</p>
<p class="r" style="margin-top:12px"><span class="m">only_the_extension</span> runs before every endpoint (a <b>middleware</b>). An Origin that is not chrome-extension:// gets status 403: "Only the extension may use this server."</p>
<p class="r" style="margin-top:12px">Why: without it, any web page you open could send requests to the server on your computer, for example to read files or to call the AI through it.</p>
<p class="r soft" style="margin-top:12px">No Origin at all (the tests, command-line tools) is allowed. The CORS rule (line 26) lets the extension read the replies.</p>`);

P.push(`<h1>When the AI call fails</h1>
<p class="r">Anywhere in the flows, a failed AI call raises <span class="m">LlmError</span> (llm.py).</p>
<p class="r" style="margin-top:12px"><span class="m">llm_failed</span> catches it for every endpoint, turns it into one plain sentence (<span class="m">friendly_error</span>), and replies:</p>
<div class="rows" style="margin-top:10px">
  <div class="kv r"><b>400</b><span>no Base URL or Model ID</span></div>
  <div class="kv r"><b>502</b><span>every other AI failure</span></div>
</div>
<p class="r" style="margin-top:12px">After each successful AI reply, <span class="m">ollama_context</span> asks Ollama for its real window size and adds it to the reply.</p>`);

P.push(prob(`Status 422 for every request.`,
  `The JSON from the panel does not match models.py: a field missing or renamed.`,
  `The reply body names the field. Compare requestContext in src/server.js with models.py.`));

P.push(prob(`Status 500, "The local server had a problem (500)".`,
  `The Python code crashed.`,
  `The server window shows a traceback: the last lines name the file and line.`));

P.push(prob(`Status 502 with a sentence about the AI.`,
  `The AI call failed. The sentence says why: key, model name, Ollama not running, too slow.`,
  `Settings, or the AI service itself. The sentences are in llm.py, friendly_error.`));

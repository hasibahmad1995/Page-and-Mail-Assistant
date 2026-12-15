const P = [];

P.push(`<h1>Call chain: Send</h1>
${say("This follows one question from the moment you press Enter until the answer appears. The same example is used on every page, so you can watch the same data move along.")}
<div class="box rows">
  ${kv('Starts', 'you press Enter in the input')}
  ${kv('Ends', 'the answer is shown in the chat')}
</div>
<p class="r" style="margin-top:16px"><b>The example used on every page:</b></p>
<div class="rows" style="margin-top:6px;gap:4px">
  <p class="r">· the tab: <span class="m">https://jobs.fi/123</span>, "Data Engineer at Acme", 12,345 characters, one address <span class="m">jobs@acme.fi</span></p>
  <p class="r">· Settings: Ollama, <span class="m">qwen3:8b</span>, window 16,384</p>
  <p class="r">· no chat yet; you type "What skills do they want?"</p>
</div>`);

P.push(`<h1>Words used here</h1>
${say("A program is made of small named pieces called functions. One function asks another to do a job, hands it some values, and gets a result back. These five words describe that.")}
<div class="rows" style="gap:10px">
  <div class="def r"><b>parameter</b><span class="what">a name in the definition: <span class="m">function post(path, body)</span>.</span></div>
  <div class="def r"><b>argument</b><span class="what">the value given in a call: <span class="m">post("/chat", ...)</span>. Inside post, path = "/chat".</span></div>
  <div class="def r"><b>variable</b><span class="what">a name made inside the function. It is gone when the function ends.</span></div>
  <div class="def r"><b>return value</b><span class="what">what the function hands back to the line that called it.</span></div>
  <div class="def r"><b>async</b><span class="what">a function that can wait. Called, it returns at once a Promise (JavaScript) or coroutine (Python): a value that arrives later. <span class="m">await</span> waits for it while the rest of the program keeps running.</span></div>
</div>`);

P.push(`<h1>The map: in the panel</h1>
${say("Inside the panel, four functions pass your question along until it leaves Edge as a message to the Python server.")}
${tree(`sendMessage()                    send.js:11
├─ requestContext(convo)         server.js:21
│   └─ ctxWindow()               memory.js:18
└─ post("/chat", body)           server.js:50
    └─ send("/chat", init)       server.js:34
        └─ fetch(url, init)      Edge
              │
              ▼  HTTP to 127.0.0.1:8765`)}
<p class="r soft" style="margin-top:12px">Indented = called inside the line above.</p>`);

P.push(`<h1>The map: in the server</h1>
${say("In the server, your question goes through a few steps. One step writes the full text for the AI, another sends it, and the answer comes back up the same way.")}
${tree(`only_the_extension(request, call_next)   main.py:30
└─ chat(req, request)                    main.py:56
    ├─ chat_flow.ainvoke(state)          graph.py:91
    │   ├─ route(state)                  graph.py:37
    │   │   └─ route_or_answer(ctx)      routing.py:21
    │   │       ├─ build_messages(ctx, "chat")  prompts.py:132
    │   │       │   ├─ page_plan, fit_page
    │   │       │   └─ system_text
    │   │       └─ call_llm(settings, messages, tools)  llm.py:80
    │   │           ├─ chat_model(settings, tools)   llm.py:65
    │   │           └─ .ainvoke(messages) ─▶ the AI
    │   └─ answer(state)                 graph.py:58
    │       └─ _answer(reply)            graph.py:51
    └─ ollama_context(req)               main.py:45`)}`);

P.push(`<h1>The map: back in the panel</h1>
${say("When the answer arrives, the panel saves it, shows it in the chat and updates the memory bar.")}
${tree(`send() returns data  ─▶  post() ─▶  sendMessage(): r
sendMessage()
├─ addMessage("assistant", r.text, ...)   chat.js:89
│   └─ renderMarkdown(text)               chat.js:28
├─ recordUsage(convo, r.usage, r.text)    memory.js:8
│   ├─ updateMeter()                      memory.js:46
│   └─ showPageStatus()                   page.js:108
└─ setBusy(false)                         ui.js:27`)}
<p class="r" style="margin-top:14px">The next pages take each box in this order.</p>`);

P.push(`<h1>1. The listener</h1>
${say("When the panel started, it told Edge: “when this button is clicked, run sendMessage”. Pressing Enter or the arrow makes Edge do exactly that.")}
${fn('$("sendBtn").addEventListener("click", sendMessage)', 'sidepanel.js:45', `
  ${kv('what', 'set once at start by bind(). Enter has its own listener that also calls sendMessage() (lines 51-56).')}
  ${kv('passes', 'Edge calls sendMessage(event). sendMessage has no parameter, so the event is ignored.')}`)}
${pass('Edge calls')}
${nx('sendMessage()')}`);

P.push(`<h1>2. sendMessage()</h1>
${say("This function handles your question. It reads what you typed, adds it to this page's chat, shows the typing dots, and asks the server for an answer.")}
${fn('async function sendMessage()', 'send.js:11', `
  ${kv('async', 'yes')}
  ${kv('parameters', 'none')}
  ${kv('variables', '<span class="m">input</span> = the text box<br><span class="m">text</span> = "What skills do they want?"<br><span class="m">convo</span> = state.convo, this page\'s conversation<br><span class="m">typing</span> = the three dots<br><span class="m">r</span> = the reply, later')}
  ${kv('returns', 'nothing (its Promise ends with undefined)')}`)}
<p class="r" style="margin-top:10px">First it adds <span class="m">{ role: "user", content: text }</span> to convo.messages (line 19). Then:</p>
${pass('calls with: convo')}
${nx('requestContext(convo)')}`);

P.push(`<h1>3. requestContext(convo, draft)</h1>
${say("The server remembers nothing, so the panel packs everything into one bundle: your settings, the page, the chat so far, the draft and your files.")}
${fn('function requestContext(convo, draft)', 'server.js:21', `
  ${kv('async', 'no')}
  ${kv('parameters', '<span class="m">convo</span> = this page\'s conversation<br><span class="m">draft</span> = not given, so undefined: convo.draft is used')}
  ${kv('variables', '<span class="m">s</span> = state.settings, <span class="m">p</span> = state.page')}
  ${kv('calls', 'ctxWindow() → 16384')}
  ${kv('returns', '<span class="m">{ settings, ctxWindow: 16384, page: { title, url, text, emails }, messages: [1 message], draft, files: [] }</span>')}`)}
${pass('back in sendMessage: <span class="m">{ ...that, text }</span> adds the new message')}
${nx('post("/chat", body)')}`);

P.push(`<h1>4. post(path, body)</h1>
${say("This turns the bundle into plain text, because only text can travel to the server, and hands it on to be sent.")}
${fn('function post(path, body)', 'server.js:50', `
  ${kv('async', 'no, but it returns send()\'s Promise, so the caller can await it')}
  ${kv('parameters', '<span class="m">path</span> = "/chat"<br><span class="m">body</span> = the object from step 3, plus text')}
  ${kv('variables', 'none')}
  ${kv('does', '<span class="m">JSON.stringify(body)</span>: the object becomes one long text')}
  ${kv('returns', 'the Promise of send()')}`)}
${pass('calls with: "/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: the text }')}
${nx('send(path, init)')}`);

P.push(`<h1>5. send(path, init)</h1>
${say("This sends the text to the server on your computer and waits for the reply. If nothing answers, it reports that the server isn't running.")}
${fn('async function send(path, init)', 'server.js:34', `
  ${kv('async', 'yes')}
  ${kv('parameters', '<span class="m">path</span> = "/chat"<br><span class="m">init</span> = { method, headers, body }')}
  ${kv('variables', '<span class="m">res</span> = the HTTP response<br><span class="m">data</span> = the reply, read from JSON')}
  ${kv('awaits', '<span class="m">fetch("http://127.0.0.1:8765/chat", init)</span> → res<br><span class="m">res.json()</span> → data')}
  ${kv('throws', 'ServerError: when nothing answers, or the status is not ok')}
  ${kv('returns', '<span class="m">data</span>')}`)}
${pass('fetch sends')}
${nx('HTTP POST /chat')}`);

P.push(`<h1>6. What travels</h1>
${say("This is exactly what goes to the server: an address, a few labels, and the bundle written as text.")}
<div class="box r m" style="font-size:.66em;line-height:1.5">POST http://127.0.0.1:8765/chat<br>Content-Type: application/json<br>Origin: chrome-extension://abcd...<br><br>{"settings": {"baseUrl": "http://localhost:11434/v1",<br>&nbsp;&nbsp;"apiKey": "", "model": "qwen3:8b", "temperature": "",<br>&nbsp;&nbsp;"maxPage": "", "profile": "..."},<br>&nbsp;"ctxWindow": 16384,<br>&nbsp;"page": {"title": "Data Engineer at Acme",<br>&nbsp;&nbsp;"url": "https://jobs.fi/123", "text": "...12,345 characters...",<br>&nbsp;&nbsp;"emails": ["jobs@acme.fi"]},<br>&nbsp;"messages": [{"role": "user", "content": "What skills do they want?"}],<br>&nbsp;"draft": {"to": "", "subject": "", "body": ""},<br>&nbsp;"files": [],<br>&nbsp;"text": "What skills do they want?"}</div>
<p class="r" style="margin-top:10px">Edge adds the <span class="m">Origin</span> line by itself: it names who sends.</p>`);

P.push(`<h1>7. only_the_extension</h1>
${say("A guard at the server's door. It looks at who is sending. Only this extension is let in; a web page is turned away.")}
${fn('async def only_the_extension(request, call_next)', 'main.py:30', `
  ${kv('async', 'yes. It runs before every endpoint (a middleware).')}
  ${kv('parameters', '<span class="m">request</span> = the HTTP request<br><span class="m">call_next</span> = a function that runs the rest: the endpoint')}
  ${kv('variables', '<span class="m">origin</span> = "chrome-extension://abcd..."')}
  ${kv('returns', 'a web page\'s origin → 403 "Only the extension may use this server."<br>else → <span class="m">await call_next(request)</span>: the endpoint\'s response')}`)}
${pass('FastAPI reads the JSON into a ChatRequest')}
${nx('chat(req, request)')}`);

P.push(`<h1>8. JSON becomes ChatRequest</h1>
${say("The server turns the text back into an organised form and checks that every part is there and of the right type. If not, it stops here.")}
<p class="r">FastAPI sees <span class="m">req: ChatRequest</span> in chat() and fills it from the JSON (Pydantic, models.py:59).</p>
<div class="rows" style="margin-top:10px;gap:6px">
  ${kv('names', 'camelCase on the wire, snake_case in Python:<br><span class="m">baseUrl</span> → <span class="m">req.settings.base_url</span><br><span class="m">ctxWindow</span> → <span class="m">req.ctx_window</span>')}
  ${kv('types', 'each field is checked: role must be "user" or "assistant", kind must be "cv", "letter" or "instructions"')}
  ${kv('wrong shape', 'FastAPI answers 422 and chat() never runs')}
</div>`);

P.push(`<h1>9. chat(req, request)</h1>
${say("The server's part for a chat message. It runs the chat steps, then packs the result into the reply for the panel.")}
${fn('async def chat(req: ChatRequest, request: Request)', 'main.py:56', `
  ${kv('async', 'yes')}
  ${kv('parameters', '<span class="m">req</span> = the ChatRequest<br><span class="m">request</span> = the raw request; it keeps req.settings for the error messages (line 57)')}
  ${kv('variables', '<span class="m">s</span> = the graph\'s final state<br><span class="m">r</span> = s["result"]')}
  ${kv('awaits', '<span class="m">chat_flow.ainvoke({"ctx": req, "text": req.text})</span> → s')}
  ${kv('returns', 'a ChatReply (step 20)')}`)}
${pass('calls with: the start state')}
${nx('chat_flow.ainvoke(state)')}`);

P.push(`<h1>10. chat_flow.ainvoke(state)</h1>
${say("The chat steps are drawn as a small map: each step does one thing and passes its notes to the next. This starts the walk through that map.")}
${fn('chat_flow = _chat_graph()', 'graph.py:77-91', `
  ${kv('what', 'a LangGraph graph, compiled once when the server starts')}
  ${kv('async', 'yes: ainvoke')}
  ${kv('parameter', 'the start state: <span class="m">{ "ctx": req, "text": "What skills do they want?" }</span>')}
  ${kv('how', 'runs a node; merges the dict the node returns into the state; follows the edge to the next node')}
  ${kv('returns', 'the final state: ctx, text, route, wants_email, reply, usage, result')}`)}
${pass('first node')}
${nx('route(state)')}`);

P.push(`<h1>11. route(state)</h1>
${say("This step lets the AI decide what you want: an answer, or an email.")}
${fn('async def route(state: ChatState)', 'graph.py:37', `
  ${kv('async', 'yes')}
  ${kv('parameter', '<span class="m">state</span>')}
  ${kv('variables', '<span class="m">r</span> = what route_or_answer returns')}
  ${kv('awaits', '<span class="m">route_or_answer(state["ctx"])</span> → r')}
  ${kv('returns', '<span class="m">{"route": "tool", "wants_email": False, "reply": "They want Python, SQL ...", "usage": {"prompt_tokens": 6000}}</span><br><span class="soft">6000: an example number</span>')}`)}
${pass('calls with: the ChatRequest')}
${nx('route_or_answer(ctx)')}`);

P.push(`<h1>12. route_or_answer(ctx)</h1>
${say("It sends your question to the AI with one extra option, “write_email”. The AI either answers in text or picks that option.")}
${fn('async def route_or_answer(ctx)', 'routing.py:21', `
  ${kv('async', 'yes')}
  ${kv('parameter', '<span class="m">ctx</span> = the ChatRequest')}
  ${kv('variables', '<span class="m">key</span> = "http://localhost:11434/v1|qwen3:8b"<br><span class="m">r</span> = what call_llm returns')}
  ${kv('awaits', '<span class="m">llm.call_llm(ctx.settings, build_messages(ctx, "chat"), [WRITE_EMAIL_TOOL])</span>')}
  ${kv('returns', '<span class="m">{**r, "write_email": False, "via": "tool"}</span><br>write_email = was "write_email" in r["tool_calls"]?')}
  ${kv('if refused', 'a 4xx answer (the model has no tools): the same request with mode "marker", and key goes into no_tools')}`)}
${pass('first the argument is built')}
${nx('build_messages(ctx, "chat")')}`);

P.push(`<h1>13. build_messages(ctx, mode)</h1>
${say("This puts together what the AI will read: first a long instruction text with the page in it, then the chat.")}
${fn('def build_messages(ctx, mode="email")', 'prompts.py:132', `
  ${kv('async', 'no')}
  ${kv('parameters', '<span class="m">ctx</span> = the ChatRequest<br><span class="m">mode</span> = "chat" (default "email")')}
  ${kv('variables', '<span class="m">page_text</span> = fit_page(ctx.page.text, page_plan(ctx, mode)["limit"])')}
  ${kv('returns', 'a list:<br><span class="m">[{"role": "system", "content": system_text(ctx, "chat", page_text)},<br>&nbsp;{"role": "user", "content": "What skills do they want?"}]</span>')}`)}
${pass('inside it, three helpers')}
${nx('page_plan, fit_page, system_text')}`);

P.push(`<h1>14. The three helpers</h1>
${say("These three work out how much of the page fits, cut it if needed, and write the instruction text.")}
${fn('def page_plan(ctx, mode)', 'prompts.py:109', `
  ${kv('variables', '<span class="m">limit</span> = 30000 (no max page set)<br><span class="m">win</span> = 16384<br><span class="m">others</span>, <span class="m">room</span> = the space left for the page')}
  ${kv('returns', '<span class="m">{"limit": 30000, "by_window": False}</span>')}`)}
${fn('def fit_page(text, limit)', 'prompts.py:123', `
  ${kv('returns', '12,345 ≤ 30,000: the text unchanged. Longer: cut at a line break, with a note')}`)}
${fn('def system_text(ctx, mode, page_text)', 'prompts.py:138', `
  ${kv('variables', '<span class="m">p</span> = ctx.page; <span class="m">chat</span> = True; <span class="m">lines</span> = a list of strings')}
  ${kv('returns', '<span class="m">"\\n".join(lines)</span>: one long text, the instructions')}`)}
<p class="r soft" style="margin-top:6px">None of them is async: they only work on text.</p>`);

P.push(`<h1>15. call_llm(settings, messages, tools)</h1>
${say("This is the call to the AI. It sends the text and waits. It gives back the AI's answer and how much text the request used.")}
${fn('async def call_llm(settings, messages, tools=None)', 'llm.py:80', `
  ${kv('async', 'yes')}
  ${kv('parameters', '<span class="m">settings</span> = ctx.settings<br><span class="m">messages</span> = the list of 2 from step 13<br><span class="m">tools</span> = [WRITE_EMAIL_TOOL]')}
  ${kv('variables', '<span class="m">msg</span> = the AI\'s reply (a LangChain AIMessage)<br><span class="m">tool_calls</span> = [] (no tool called)<br><span class="m">content</span> = "They want Python, SQL ..."<br><span class="m">usage</span> = the token counts')}
  ${kv('awaits', '<span class="m">chat_model(settings, tools).ainvoke(messages)</span> → msg')}
  ${kv('returns', '<span class="m">{"content": "...", "tool_calls": [], "usage": {"prompt_tokens": 6000}}</span>')}
  ${kv('throws', 'LlmError: timeout, network, an HTTP status')}`)}`);

P.push(`<h1>16. chat_model(settings, tools)</h1>
${say("This prepares the connection to your AI service: its address, the model name and your key.")}
${fn('def chat_model(settings, tools=None)', 'llm.py:65', `
  ${kv('async', 'no: it only builds an object')}
  ${kv('variables', '<span class="m">temperature</span> = sent_temperature(settings): None, because the box is empty<br><span class="m">model</span> = ChatOpenAI(model="qwen3:8b", base_url="http://localhost:11434/v1", api_key="no-key", timeout=180, max_retries=0, ...)')}
  ${kv('returns', '<span class="m">model.bind_tools(tools)</span>: the same model, allowed to call write_email')}`)}
${pass('call_llm awaits on it')}
${nx('.ainvoke(messages)')}`);

P.push(`<h1>17. .ainvoke(messages): the AI</h1>
${say("The text goes to the AI (Ollama on your computer, or a service online), the AI writes an answer, and the answer comes back.")}
${fn('ChatOpenAI.ainvoke(messages)', 'LangChain', `
  ${kv('async', 'yes')}
  ${kv('sends', '<span class="m">POST http://localhost:11434/v1/chat/completions</span><br>JSON: model, messages, tools')}
  ${kv('the AI', 'reads the instructions, the page and the question, and writes an answer, or a call of write_email')}
  ${kv('receives', 'JSON: <span class="m">choices[0].message</span> (content, tool_calls) and <span class="m">usage</span> (prompt_tokens, ...)')}
  ${kv('returns', 'an AIMessage: <span class="m">.content</span>, <span class="m">.tool_calls</span>, <span class="m">.response_metadata["token_usage"]</span>')}`)}
<p class="r" style="margin-top:10px">The longest wait of the whole chain is here.</p>`);

P.push(`<h1>18. Back up to the graph</h1>
${say("The answer travels back up through the functions that asked for it, each one adding its own notes.")}
<div class="chain">
  <div class="r">call_llm returns <span class="m">{content, tool_calls: [], usage}</span></div>
  ${pass('to route_or_answer')}
  <div class="r">route_or_answer returns <span class="m">{..., "write_email": False, "via": "tool"}</span></div>
  ${pass('to route')}
  <div class="r">route returns <span class="m">{"route": "tool", "wants_email": False, "reply": ..., "usage": ...}</span></div>
  ${pass('LangGraph merges it into the state')}
  <div class="r">the edge: wants_email is False → <b>"answer"</b> <span class="m soft">graph.py:83</span></div>
</div>`);

P.push(`<h1>19. answer(state)</h1>
${say("Leftover labels are removed from the answer, and it is marked as a plain answer, not an email.")}
${fn('async def answer(state: ChatState)', 'graph.py:58', `
  ${kv('async', 'yes')}
  ${kv('returns', '<span class="m">{"result": _answer(state["reply"])}</span>')}`)}
${fn('def _answer(reply)', 'graph.py:51', `
  ${kv('async', 'no')}
  ${kv('parameter', '<span class="m">reply</span> = "They want Python, SQL ..."')}
  ${kv('variables', '<span class="m">shown</span> = the reply without &lt;email&gt; or &lt;write_email/&gt; tags, trimmed')}
  ${kv('returns', '<span class="m">{"kind": "answer", "text": shown, "offer_draft": False}</span><br>offer_draft = does shown look like an email?')}`)}
${pass('the edge: answer → END. ainvoke returns the final state to chat()')}
${nx('back in chat()')}`);

P.push(`<h1>20. chat() answers</h1>
${say("The server asks Ollama how much text the model can really hold, then sends the answer back to the panel.")}
${fn('ollama_context(req) → detect_context(settings)', 'main.py:45, ollama.py:14', `
  ${kv('async', 'yes, both')}
  ${kv('does', 'GET http://localhost:11434/api/ps: the models Ollama has loaded')}
  ${kv('returns', '<span class="m">{"model": "qwen3:8b", "size": 16384}</span>, or None (not local, not found)')}`)}
<p class="r" style="margin-top:10px">chat() returns <span class="m">ChatReply(kind="answer", route="tool", text=..., offer_draft=False, usage=..., ollama_ctx=...)</span>. FastAPI writes it as JSON, camelCase, without empty fields:</p>
<div class="box r m" style="font-size:.66em;margin-top:8px">{"kind": "answer", "route": "tool", "text": "They want Python, SQL ...",<br>&nbsp;"offerDraft": false, "note": "", "usage": {"promptTokens": 6000},<br>&nbsp;"ollamaCtx": {"model": "qwen3:8b", "size": 16384}}</div>`);

P.push(`<h1>21. Back in send()</h1>
${say("The panel reads the reply, keeps Ollama's number, and hands the answer to sendMessage, which was waiting for it.")}
<div class="chain">
  <div class="r"><span class="m">res</span> = the response; status 200, so ok</div>
  ${pass('<span class="m">await res.json()</span>')}
  <div class="r"><span class="m">data</span> = the object above</div>
  ${pass('data.ollamaCtx exists')}
  <div class="r">applyOllamaContext(data.ollamaCtx): kept in state.ollamaCtx <span class="m soft">memory.js:25</span></div>
  ${pass('return data')}
  <div class="r">post's Promise ends with data ${right} in sendMessage: <span class="m">const r = await post(...)</span></div>
</div>`);

P.push(`<h1>22. sendMessage() goes on</h1>
${say("The answer is added to this page's chat, the memory bar is updated, the answer appears, and the buttons work again.")}
<div class="chain">
  <div class="r">typing.remove(); clearNotice() <span class="m soft">send.js:25-26</span></div>
  ${pass('r.kind is "answer"')}
  <div class="r"><span class="m">convo.messages.push({ role: "assistant", content: r.text, offerDraft: false })</span> <span class="m soft">send.js:42</span></div>
  ${pass('')}
  <div class="r">recordUsage(convo, r.usage, r.text) <span class="m soft">send.js:43</span></div>
  ${pass('still the page in front?')}
  <div class="r">addMessage("assistant", r.text, false, 1) <span class="m soft">send.js:44</span></div>
  ${pass('finally')}
  <div class="r">setBusy(false) <span class="m soft">send.js:56</span></div>
</div>`);

P.push(`<h1>23. addMessage(role, text, offerDraft, index)</h1>
${say("This draws the answer in the chat, with Copy and Forget buttons under it.")}
${fn('function addMessage(role, text, offerDraft, index)', 'chat.js:89', `
  ${kv('async', 'no')}
  ${kv('parameters', '<span class="m">role</span> = "assistant"<br><span class="m">text</span> = "They want Python, SQL ..."<br><span class="m">offerDraft</span> = false<br><span class="m">index</span> = 1, its place in convo.messages')}
  ${kv('variables', '<span class="m">el</span> = the new message box<br><span class="m">actions</span> = the row of buttons<br><span class="m">copy</span>, <span class="m">forget</span> = two buttons')}
  ${kv('calls', 'renderMarkdown(text) → elements, never HTML text')}
  ${kv('returns', 'nothing. It adds el to the chat and scrolls down.')}`)}`);

P.push(`<h1>24. recordUsage(convo, usage, keptText)</h1>
${say("This works out how full the AI's memory is now and updates the bar under the buttons.")}
${fn('function recordUsage(convo, usage, keptText)', 'memory.js:8', `
  ${kv('async', 'no')}
  ${kv('parameters', '<span class="m">convo</span>; <span class="m">usage</span> = { promptTokens: 6000 }; <span class="m">keptText</span> = the answer, e.g. 400 characters')}
  ${kv('changes', '<span class="m">convo.promptTokens = 6000</span><br><span class="m">convo.usedTokens = 6000 + 400 ÷ 4 = 6100</span>')}
  ${kv('calls', 'updateMeter(): 6100 ÷ 16384 = 37% → "Memory 37% used"<br>showPageStatus(): the status line again')}
  ${kv('returns', 'nothing')}`)}
<p class="r" style="margin-top:12px">The chain ends. convo.messages now holds 2 messages, sent with the next question.</p>`);

P.push(`<h1>If you ask for an email</h1>
${say("If you ask for an email, the AI picks the write_email option instead of answering. Then the AI writes the email, the server splits it into To, Subject and Body, and checks the address.")}
<p class="r">"Write an email to apply": route_or_answer returns <span class="m">"write_email": True</span> ${right} <span class="m">{"wants_email": True}</span> ${right} the edge goes to write_email:</p>
${tree(`write_email(state)          graph.py:42
└─ call_llm(settings, build_messages(ctx, "email"))
read_email(state)           graph.py:62
└─ extract_email(reply)     email_parse.py:23
     → {to, subject, body, rest} or None
check_recipient(state)      graph.py:68
├─ checked_draft(email, page, messages, draft)   email_parse.py:73
│    → {to, subject, body}
└─ draft_note(to, page)     email_parse.py:90 → the note`)}
<p class="r" style="margin-top:8px">Reply: <span class="m">{kind: "email", draft, note}</span>. The panel: replaceDraft(convo, r.draft), the note into convo.messages, showDraft() (send.js:28-37).</p>`);

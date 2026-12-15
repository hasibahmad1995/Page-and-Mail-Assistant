const P = [];

P.push(start('Asking a question', ['input', 'send', 'chat'], `
  ${kv('You do', 'type "What skills do they want?" and press Enter')}
  ${kv('You get', 'an answer in the chat')}`));

P.push(`<h1>In the panel</h1>
${chain(
  step('Enter in the input, or ↑', 'listeners: sidepanel.js:45, 51-56'),
  step('<b>sendMessage()</b>: empty, or already busy? stop', 'send.js:11-15'),
  step('the message is added to <span class="m">convo.messages</span> and shown', 'send.js:19-20'),
  step('setBusy(true): Send, Draft email and the clear buttons are off; typing dots appear', 'ui.js:27'),
  step('<span class="m">post("/chat", { ...requestContext(convo), text })</span>', 'send.js:24')
)}`);

P.push(`<h1>post(): the request</h1>
${chain(
  step('<span class="m">fetch("http://127.0.0.1:8765/chat", POST, JSON)</span>', 'server.js:34-52'),
  step('<b>await</b>: sendMessage waits here; the panel stays usable', ''),
  step('error status? ' + right + ' throw ServerError with the server\'s text', 'server.js:42-45'),
  step('ok ' + right + ' the reply as an object', '')
)}
<p class="r soft" style="margin-top:10px">await = "wait for this result, then go on", without freezing the page.</p>`);

P.push(`<h1>In the server</h1>
${chain(
  step('FastAPI checks the JSON against ChatRequest, then runs chat()', 'main.py:56, models.py'),
  step('<span class="m">chat_flow.ainvoke(...)</span>: the chat graph runs', 'graph.py'),
  step('<b>route</b>: route_or_answer asks the AI, with the chat rules and the write_email tool', 'routing.py:21')
)}`);

P.push(`<h1>The AI decides</h1>
<p class="r">The chat rules say: "If the user wants an email written or changed ... call the write_email tool. Otherwise answer the user's message in plain text."</p>
<div class="rows" style="margin-top:12px;gap:8px">
  ${kv('plain text', '→ the answer step')}
  ${kv('write_email', '→ the email step ("Asking for an email in the chat")')}
</div>
<p class="r" style="margin-top:12px">A question about skills ${right} plain text.</p>`);

P.push(`<h1>call_llm: the AI request</h1>
${chain(
  step('ChatOpenAI (LangChain) with your Base URL, key and model', 'llm.py:65'),
  step('sends the messages, and the tool if given', 'llm.py:80'),
  step('returns: <span class="m">content</span> (text), <span class="m">tool_calls</span> (tool names), <span class="m">usage</span> (tokens counted by the AI service)', ''),
  step('a failure becomes LlmError: timeout, network, a status like 401', 'llm.py:86-95')
)}`);

P.push(`<h1>Back to the panel</h1>
${chain(
  step('<b>answer</b> step: <span class="m">{ kind: "answer", text, offer_draft }</span>', 'graph.py:51-59'),
  step('chat() returns ChatReply as JSON', 'main.py:59-61'),
  step('sendMessage: the answer goes into <span class="m">convo.messages</span>; addMessage shows it with Copy and Forget', 'send.js:42-44, chat.js:89'),
  step('recordUsage: the memory bar', 'memory.js:8'),
  step('<b>finally</b>: setBusy(false)', 'send.js:55-57')
)}`);

P.push(`<h1>Showing the answer safely</h1>
<p class="r">renderMarkdown (chat.js:28) turns **bold**, lists and <span class="m">\`code\`</span> into elements made with <span class="m">createElement</span> and <span class="m">textContent</span>.</p>
<p class="r" style="margin-top:10px">Never <span class="m">innerHTML</span>. So HTML inside an answer is shown as text and never runs.</p>
<p class="r soft" style="margin-top:10px">The answer comes from a model that read an untrusted web page.</p>`);

P.push(prob(`Your message jumps back into the input box and a notice appears.`,
  `The request failed. sendMessage removed your message from the chat (convo.messages.pop()) and put the text back.`,
  `Read the notice ("When something fails"). send.js:46-54.`));

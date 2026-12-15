const P = [];

P.push(`<h1>server/llm.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>1: LlmError</span></div>
  <div class="kv r"><b>Functions:</b><span>8: is_local, sent_temperature, _drop_placeholder_key, _http_client, chat_model, call_llm, _text_of, friendly_error</span></div>
  <div class="kv r"><b>Variables:</b><span>_NO_KEY, _http, and 3 patterns</span></div>
  <div class="kv r"><b>Imports:</b><span>LangChain's ChatOpenAI, openai, httpx, and from config, jscompat</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it is the only file that sends requests to the AI.</p>`);

P.push(`<h1>One format, many AI services</h1>
<p class="r">Many AI services accept requests in the same shape OpenAI uses: a list of messages, a model name, an address. This is called the <b>OpenAI-compatible</b> format. Ollama accepts it at <span class="m">http://localhost:11434/v1</span>.</p>
<p class="r" style="margin-top:12px"><b>LangChain's ChatOpenAI</b> is a class that sends requests in that format. Give it the Base URL and Model ID from Settings, and it works with any such service.</p>
<p class="r soft" style="margin-top:10px">Tested with Ollama. Online services: only the format was checked.</p>`);

P.push(`<h1>call_llm(): one AI request</h1>
<div class="chain">
  <div class="r">no Base URL or Model ID? ${right} LlmError "no_settings"</div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">build ChatOpenAI <span class="soft">(chat_model, next page)</span></div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">tools given? ${right} <span class="m">bind_tools</span> attaches them</div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">send the messages and wait <span class="m soft">ainvoke</span></div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">return: the text, the names of tools called, the prompt token count</div>
</div>
<p class="r" style="margin-top:10px">No text and no tool call? ${right} LlmError "empty".</p>`);

P.push(`<h1>chat_model(): the settings it uses</h1>
<div class="rows">
  <div class="kv r"><b>model, base_url</b><span>from Settings</span></div>
  <div class="kv r"><b>api_key</b><span>your key, or "no-key" (next page)</span></div>
  <div class="kv r"><b>timeout</b><span>180 seconds, then it gives up</span></div>
  <div class="kv r"><b>max_retries</b><span>0: one try. Silent retries would make a failure take minutes.</span></div>
  <div class="kv r"><b>temperature</b><span>only if you set one and the AI is local</span></div>
</div>
<p class="r" style="margin-top:12px"><b>Temperature</b>: how varied the wording is. Low = steadier. Online models may refuse values, so it is never sent to them.</p>`);

P.push(`<h1>Running without an API key</h1>
<p class="r">Ollama needs no key. But the OpenAI library refuses to start without one.</p>
<p class="r" style="margin-top:12px">So the code gives it the placeholder "no-key".</p>
<p class="r" style="margin-top:12px">Just before the request leaves, <span class="m">_drop_placeholder_key</span> removes that key from it again. Ollama receives no key at all.</p>`);

P.push(`<h1>Errors in plain words</h1>
<p class="r">Each failure becomes an LlmError with a code or the service's status. <span class="m">friendly_error</span> turns it into one sentence:</p>
<div class="rows" style="margin-top:10px;gap:6px">
  <div class="kv r"><b>network</b><span>"Can't reach Ollama. Make sure Ollama is running ..."</span></div>
  <div class="kv r"><b>timeout</b><span>"The model took more than 3 minutes to answer ..."</span></div>
  <div class="kv r"><b>401</b><span>"Your API key wasn't accepted ..."</span></div>
  <div class="kv r"><b>402</b><span>"Your provider account is out of credit ..."</span></div>
  <div class="kv r"><b>404</b><span>model not found, or the Base URL looks wrong</span></div>
  <div class="kv r"><b>429</b><span>"The provider is limiting requests right now ..."</span></div>
  <div class="kv r"><b>5xx</b><span>"The AI provider is having problems right now ..."</span></div>
</div>
<p class="r soft" style="margin-top:8px">"setup" errors also open Settings in the panel.</p>`);

P.push(prob(`"Can't reach Ollama. Make sure Ollama is running ..."`,
  `Nothing answered at the Base URL.`,
  `Is Ollama running (its icon in the system tray)? Is the Base URL http://localhost:11434/v1?`));

P.push(prob(`"The model "..." wasn't found. Check the Model ID in Settings ..."`,
  `The Model ID does not match a model the service has.`,
  `For Ollama, run <span class="m">ollama list</span> in a terminal and copy the exact name, for example qwen3:8b.`));

P.push(prob(`"The model took more than 3 minutes to answer."`,
  `The 180-second timeout. Common with local models on long pages.`,
  `Try again, use a smaller model, or lower max page size.`));

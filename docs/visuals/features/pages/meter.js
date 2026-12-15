const P = [];

P.push(start('The memory bar', ['meter'], `
  <p class="r">"Memory 42% used": how full the model's window is. Shown only when the window size is known.</p>
  <p class="r soft">src/memory.js</p>`));

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>token</b><span class="what">the unit a model reads text in: a word or part of a word. English: about 4 characters.</span></div>
  <div class="def r"><b>context window</b><span class="what">the most tokens one request can hold: instructions, page, files, chat and the reply together.</span></div>
</div>`);

P.push(`<h1>Where the numbers come from</h1>
${chain(
  step('each AI reply comes with <span class="m">usage.promptTokens</span>: the AI service counted the tokens of the request', 'llm.py:101-103'),
  step('recordUsage: <span class="m">usedTokens = promptTokens + reply length ÷ 4</span>', 'memory.js:8-13'),
  step('÷ 4 is an estimate: the next request carries this reply too', '')
)}
<div class="box r" style="margin-top:12px">
  <p>promptTokens 6,000; reply 2,000 characters</p>
  <p>6,000 + 2,000 ÷ 4 = 6,500</p>
  <p>window 16,384 ${right} 6,500 ÷ 16,384 = 40%</p>
</div>`);

P.push(`<h1>The window size</h1>
<p class="r">ctxWindow() (memory.js:18), first that applies:</p>
<div class="rows" style="margin-top:10px;gap:8px">
  ${kv('1. Ollama', 'its real figure, if the Base URL is local and the server found it')}
  ${kv('2. Settings', 'the number you typed under Context window')}
  ${kv('3. none', '0: no bar')}
</div>`);

P.push(`<h1>Asking Ollama</h1>
${chain(
  step('after each reply the server calls Ollama: <span class="m">GET /api/ps</span>', 'detect_context, ollama.py:14'),
  step('/api/ps lists the models loaded now, each with its <span class="m">context_length</span>', ''),
  step('sent back to the panel as <span class="m">ollamaCtx</span>', 'main.py:61'),
  step('applyOllamaContext: kept in state; the bar and status are redrawn', 'memory.js:25')
)}
<p class="r soft" style="margin-top:10px">Why: model pages list the most a model can take (phi3: 131,072). Ollama runs it with its own setting (16,384 on the test machine).</p>`);

P.push(`<h1>What the bar says</h1>
<div class="rows" style="gap:10px">
  ${kv('under 75%', '"Memory 40% used"')}
  ${kv('75% or more', '"Memory 80% used. Consider Clear memory soon."')}
  ${kv('request ≥ 95%', '"Memory full: the oldest messages may already be forgotten. Press Clear memory."')}
</div>
<p class="r soft" style="margin-top:10px">updateMeter, memory.js:46-62</p>`);

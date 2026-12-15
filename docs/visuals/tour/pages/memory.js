const P = [];

P.push(`<h1>src/memory.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>5: recordUsage, ctxWindow, applyOllamaContext, showCtxHint, updateMeter</span></div>
  <div class="kv r"><b>Variables:</b><span>none</span></div>
  <div class="kv r"><b>Imports:</b><span>from state, page, settings, files</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> the memory bar under the text box: how full the model's window is.</p>`);

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:16px">
  <div class="def r"><b>Token</b><span class="what">the piece of text a model reads at a time. Measured with qwen3 on English text: 3.75 to 4.4 characters per token.</span></div>
  <div class="def r"><b>Context window</b><span class="what">the most tokens a model reads in one request: instructions, page, files, chat and the reply together.</span></div>
</div>`);

P.push(`<h1>ctxWindow(): which window size</h1>
<div class="chain">
  <div class="r">Ollama reported a size for this model, and Base URL is local?</div>
  <div class="r" style="padding-left:1.2em">${right} use Ollama's number</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">otherwise: the number typed in Settings</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">otherwise: 0 = unknown</div>
</div>
<p class="r" style="margin-top:14px"><b>Why Ollama's number wins:</b> a model page lists the most a model can take (phi3: 131,072), but Ollama runs it with a smaller default (16,384 on the test machine).</p>`);

P.push(`<h1>Where the numbers come from</h1>
<p class="r">After each reply, the server sends two numbers along:</p>
<div class="rows" style="margin-top:12px">
  <div class="kv r"><b>promptTokens</b><span>how many tokens the model read for this request, counted by the model's server</span></div>
  <div class="kv r"><b>ollamaCtx</b><span>Ollama's real window size</span></div>
</div>
<p class="r" style="margin-top:14px"><span class="m">recordUsage</span> estimates the next request:</p>
<p class="r" style="margin-top:6px">usedTokens = promptTokens + (characters of the reply that are kept ÷ 4)</p>`);

P.push(`<h1>updateMeter(): the bar's text</h1>
<div class="rows" style="gap:10px">
  <div class="kv r"><b>window unknown</b><span>no bar</span></div>
  <div class="kv r"><b>under 75%</b><span>"Memory 40% used"</span></div>
  <div class="kv r"><b>75% or more</b><span>"Memory 80% used. Consider Clear memory soon."</span></div>
  <div class="kv r"><b>promptTokens ≥ 95%</b><span>"Memory full: the oldest messages may already be forgotten. Press Clear memory."</span></div>
</div>
<p class="r" style="margin-top:14px"><b>Why "forgotten":</b> when a request is longer than the window, the model's server (for example Ollama) cuts it to fit. The oldest part is lost (code comment, line 54).</p>`);

P.push(prob(`There is no memory bar.`,
  `The window is unknown: an online model with no number in Settings, or Ollama before the first reply.`,
  `Type the model's window in Settings, or send one message with Ollama.`));

P.push(prob(`The bar never moves, though replies arrive.`,
  `promptTokens did not arrive. This happened once: the server sent <span class="m">prompt_tokens</span> while the panel read <span class="m">promptTokens</span> (fixed 25 Nov).`,
  `The field names in server/models.py and in recordUsage must match.`));

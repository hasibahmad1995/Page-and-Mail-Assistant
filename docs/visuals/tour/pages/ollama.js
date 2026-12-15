const P = [];

P.push(`<h1>server/ollama.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>1: detect_context</span></div>
  <div class="kv r"><b>Variables:</b><span>1 pattern</span></div>
  <div class="kv r"><b>Imports:</b><span>httpx, and from jscompat, llm</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it asks Ollama which window size it really runs the model with.</p>`);

P.push(`<h1>Why ask</h1>
<p class="r">A model's page lists the most it can take: phi3, 131,072 tokens.</p>
<p class="r" style="margin-top:12px">Ollama runs it with a smaller setting: 16,384 on the test machine.</p>
<p class="r" style="margin-top:12px">Past 16,384 the model starts forgetting. So the page budget and the memory bar must use 16,384.</p>`);

P.push(`<h1>detect_context(): the steps</h1>
<div class="chain">
  <div class="r">not local, or no model? ${right} nothing</div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">ask <span class="m">http://localhost:11434/api/ps</span> <span class="soft">(Base URL without /v1)</span></div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">Ollama lists the models loaded right now, each with its <span class="m">context_length</span></div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">find our model <span class="soft">("qwen3" also matches "qwen3:latest")</span></div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">return { model, size }</div>
</div>
<p class="r soft" style="margin-top:8px">main.py calls it after each AI reply: only then is the model surely loaded.</p>`);

P.push(prob(`Settings never says "Ollama runs ... with ... tokens".`,
  `/api/ps did not list the model: no reply yet, another local server (not Ollama), or an older Ollama.`,
  `Send one message first. Or type the window size in Settings.`));

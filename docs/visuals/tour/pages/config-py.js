const P = [];

P.push(`<h1>server/config.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>none</span></div>
  <div class="kv r"><b>Variables:</b><span>4 fixed values</span></div>
  <div class="kv r"><b>Imports:</b><span>none</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> numbers the server uses, in one place.</p>`);

P.push(`<h1>The 4 values</h1>
<div class="rows">
  <div class="kv r"><b>DEFAULT_MAX_PAGE</b><span>30000: page characters sent when Settings has no max page size <span class="soft">(prompts.py)</span></span></div>
  <div class="kv r"><b>ANSWER_ROOM_TOKENS</b><span>1000: window space kept free for the reply <span class="soft">(prompts.py)</span></span></div>
  <div class="kv r"><b>CHARS_PER_TOKEN</b><span>3.5: the estimate for turning tokens into characters <span class="soft">(prompts.py)</span></span></div>
  <div class="kv r"><b>REQUEST_TIMEOUT_S</b><span>180: seconds before an AI call gives up <span class="soft">(llm.py)</span></span></div>
</div>
<p class="r soft" style="margin-top:12px">The server's address and port are not here. They are in start-server.bat and src/config.js.</p>`);

P.push(`<h1>Is 3.5 right?</h1>
<p class="r">The comment says 3.5 is "on the safe side". Measured with qwen3 on 26 Nov:</p>
<div class="rows" style="margin-top:12px">
  <div class="kv r"><b>English</b><span>3.75 to 4.4 characters per token: 3.5 is safe</span></div>
  <div class="kv r"><b>short German, Banglish</b><span>3.1 to 3.2: 3.5 guesses slightly too many characters fit</span></div>
</div>
<p class="r" style="margin-top:12px">So for those texts the page share can be a little too big. The 1,000 reply tokens usually absorb it.</p>`);

P.push(prob(`"The model took more than 3 minutes to answer. Local models can be slow on long pages: try again, or use a faster model."`,
  `The AI call took longer than REQUEST_TIMEOUT_S (180 seconds), so llm.py stopped waiting.`,
  `A smaller Max page size in Settings, or a faster model. Raising 180 here makes the panel wait longer.`));

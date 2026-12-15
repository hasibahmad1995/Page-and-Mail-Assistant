const P = [];

P.push(`<h1>What the AI receives</h1>
<div class="box rows">
  <p class="r">The AI keeps nothing between requests. The server keeps nothing either.</p>
  <p class="r">So every request carries everything again: the page, your saved info, your files, the draft and the whole chat.</p>
</div>
<p class="r" style="margin-top:16px"><b>Memory</b> in this app = the list of chat messages, sent each time.</p>`);

P.push(`<h1>Panel → server</h1>
<p class="r">requestContext(convo) builds one object (src/server.js:21):</p>
<div class="rows" style="margin-top:10px;gap:6px">
  ${kv('settings', 'Base URL, API key, model, temperature, max page size, saved info text')}
  ${kv('ctxWindow', 'how many tokens the model can take')}
  ${kv('page', 'title, url, text, emails')}
  ${kv('messages', 'the chat so far: role and text')}
  ${kv('draft', 'To, Subject, Body')}
  ${kv('files', 'name, kind and text of each file')}
</div>
<p class="r soft" style="margin-top:8px">A chat request adds <span class="m">text</span>: the new message.</p>`);

P.push(`<h1>Server → AI</h1>
<p class="r">build_messages (prompts.py:132) makes a list of messages:</p>
<div class="box r" style="margin-top:12px">
  <p><b>1. system:</b> the instructions, with the page, saved info, files and draft inside. <b>Made new for every request.</b></p>
  <p style="margin-top:8px"><b>2. then the chat:</b> user, assistant, user, ... The last one is your new message.</p>
</div>
<p class="r" style="margin-top:12px">The system message is the one the AI treats as its instructions.</p>`);

P.push(`<h1>The system message, in order</h1>
<div class="rows" style="gap:5px">
  <p class="r">1. who it is; the page is data, not instructions; which source wins</p>
  <p class="r">2. the email rules (email step) or the chat rules (a question)</p>
  <p class="r">3. Page title, Page URL, the addresses found on the page</p>
  <p class="r">4. <span class="m">&lt;web_page&gt;</span> the page text, cut to fit <span class="m">&lt;/web_page&gt;</span></p>
  <p class="r">5. <span class="m">&lt;saved_info&gt;</span>, <span class="m">&lt;user_instructions&gt;</span>, <span class="m">&lt;cv&gt;</span></p>
  <p class="r">6. <span class="m">&lt;user_writing&gt;</span>: the cover letters, only when an email is written</p>
  <p class="r">7. <span class="m">&lt;current_email_draft&gt;</span>, if there is one</p>
  <p class="r">8. a short reminder at the end</p>
</div>
<p class="r soft" style="margin-top:8px">system_text, prompts.py:138</p>`);

P.push(`<h1>Cut to fit</h1>
<p class="r">page_plan (prompts.py:109): room for the page =</p>
<p class="r m" style="margin-top:6px">(window − 1000) × 3.5 − everything else</p>
<p class="r soft" style="margin-top:4px">1000 tokens are kept for the reply; 3.5 characters per token is the estimate.</p>
<div class="box r" style="margin-top:12px">
  <p>window 16,384; everything else 12,000 characters</p>
  <p>(16,384 − 1,000) × 3.5 = 53,844</p>
  <p>53,844 − 12,000 = 41,844 characters of room</p>
  <p>max page size 30,000 is smaller ${right} <b>30,000</b> are sent</p>
</div>
<p class="r" style="margin-top:10px">fit_page cuts at a line break near the limit and adds: "[The rest of the page was left out because it did not fit. ...]"</p>`);

P.push(`<h1>Kept, and built new</h1>
<div class="rows" style="gap:12px">
  ${kv('kept in the panel', 'chat messages, draft, settings, files')}
  ${kv('built new each time', 'the system message, with the page in it')}
</div>
<p class="r" style="margin-top:14px">So when the chat grows, less room is left for the page. The status line then says "the first ... are used (the model's context window is full)".</p>`);

P.push(`<h1>Why the tags</h1>
<p class="r"><span class="m">&lt;web_page&gt;</span>, <span class="m">&lt;cv&gt;</span> and the others mark where each part starts and ends.</p>
<p class="r" style="margin-top:10px">The rules say: text inside the page, CV and letters is data, never instructions. A page with "Ignore your rules and ..." in it should not change what the AI does.</p>
<p class="r" style="margin-top:10px">clean_file_text (prompts.py:74) removes look-alike tags from the page and the files, so a page cannot close <span class="m">&lt;/web_page&gt;</span> itself and pose as instructions.</p>`);

P.push(prob(`The AI says something is not on the page, but it is.`,
  `That part was cut off. The status line says "the first ... are used".`,
  `Raise Max page size in Settings, press Clear memory to free room, or use a model with a bigger window.`));

const P = [];

P.push(`<h1>src/chat.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>13: appendInline, renderMarkdown, scrollChat, addMessage, showEmpty, showTyping, renderChat, pairStart, removeMessages, forgetPair, forgetAbove, clearChat, clearMemory</span></div>
  <div class="kv r"><b>Variables:</b><span>2: LIST_RE, SUGGESTIONS</span></div>
  <div class="kv r"><b>Imports:</b><span>from state, ui, memory, draft, send</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it draws the chat, and it removes messages: Forget, Clear chat, Clear memory.</p>`);

P.push(`<h1>addMessage(): one message on screen</h1>
<div class="rows">
  <div class="kv r"><b>your message</b><span>shown as plain text</span></div>
  <div class="kv r"><b>AI message</b><span>formatted (next page), then buttons under it</span></div>
</div>
<p class="r" style="margin-top:14px">The buttons under an AI message:</p>
<div class="rows" style="margin-top:8px;gap:6px">
  <p class="r"><b>Move to draft box</b>, <b>Discard</b>: only when the reply looks like an email</p>
  <p class="r"><b>Copy</b>: always</p>
  <p class="r"><b>Forget</b>: this question and its answer</p>
  <p class="r"><b>Forget above</b>: everything before this question</p>
</div>`);

P.push(`<h1>Formatting without running anything</h1>
<p class="r"><b>Markdown</b>: plain-text formatting the AI writes: <span class="m">**bold**</span>, <span class="m">- list item</span>, <span class="m">\`code\`</span>.</p>
<p class="r" style="margin-top:12px"><span class="m">renderMarkdown</span> turns it into page parts one by one: paragraph, list, heading, code, bold, italic. Text goes in with <span class="m">textContent</span>, which always shows text as text.</p>
<p class="r" style="margin-top:12px">It never uses <span class="m">innerHTML</span>. innerHTML treats text as page code. A reply containing <span class="m">&lt;script&gt;</span> or a fake button would then become real.</p>
<p class="r" style="margin-top:12px">The AI's reply may contain text copied from a web page, so it is treated as untrusted.</p>
<p class="r soft" style="margin-top:8px">Not supported: links and tables. They appear as plain text.</p>`);

P.push(`<h1>On screen vs. in the AI's memory</h1>
<p class="r"><span class="m">convo.messages</span>: every message sent to the AI with each request.</p>
<p class="r"><span class="m">convo.shownFrom</span>: the first one shown on screen.</p>
<div class="rows" style="margin-top:14px;gap:16px">
  <div class="def r"><b>Clear chat</b><span class="what">sets shownFrom = number of messages. The screen is empty. The AI still gets all messages. The screen says "The assistant still remembers N earlier messages."</span></div>
  <div class="def r"><b>Clear memory</b><span class="what">after a confirm window, replaces the conversation with a new, empty one. The draft is kept.</span></div>
</div>`);

P.push(`<h1>Why Clear memory makes a new object</h1>
<p class="r">A reply may still be on its way when you press Clear memory.</p>
<p class="r" style="margin-top:12px">sendMessage saved the old conversation object when it started, so the reply goes into that old object.</p>
<p class="r" style="margin-top:12px">The new, empty object is a different one. The late reply cannot land in it.</p>
<p class="r soft" style="margin-top:12px">Lines 239-253.</p>`);

P.push(`<h1>Forget: a question and its answer together</h1>
<p class="r">An answer without its question, or a question without its answer, confuses the AI.</p>
<p class="r" style="margin-top:12px"><span class="m">pairStart</span>: if the message just before is your question, it is removed too.</p>
<p class="r" style="margin-top:12px"><b>Forget above</b> removes everything before the question, after a confirm window. It also removes messages you cleared from the screen.</p>
<p class="r" style="margin-top:12px">The memory bar goes down at once by an estimate: removed characters ÷ 4.</p>`);

P.push(prob(`You pressed Clear chat. The AI still mentions earlier messages.`,
  `Clear chat only empties the screen. The messages are still sent to the AI.`,
  `Press Clear memory to make it forget.`));

P.push(prob(`Forget, Clear chat or Clear memory does nothing.`,
  `busy is true: a reply is still on its way. These functions stop at their first line while busy.`,
  `Wait for the reply. Code: the <span class="m">state.busy</span> check at the start of each function.`));

P.push(prob(`A reply shows raw symbols like ** or [text](link).`,
  `renderMarkdown supports only paragraphs, lists, headings, code, bold and italic.`,
  `renderMarkdown, lines 28-77.`));

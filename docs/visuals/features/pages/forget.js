const P = [];

P.push(start('Clear chat, Forget, Clear memory', ['chat', 'clearchat', 'clearmem'], `
  ${kv('Clear chat', 'clears the screen only')}
  ${kv('Forget', 'one question and its answer')}
  ${kv('Forget above', 'everything older than that question')}
  ${kv('Clear memory', 'this page\'s whole chat')}
  <p class="r soft">The draft and saved info stay in all four.</p>`));

P.push(`<h1>Screen and memory are two things</h1>
<div class="rows" style="gap:12px">
  ${kv('memory', '<span class="m">convo.messages</span>: every message, sent to the AI with each request')}
  ${kv('screen', 'the messages from <span class="m">convo.shownFrom</span> on')}
</div>
<div class="box r" style="margin-top:14px">
  <p class="m">messages: [q1, a1, q2, a2, q3, a3]</p>
  <p class="m">shownFrom: 4 → the screen shows q3, a3</p>
  <p>the AI still gets all 6</p>
</div>`);

P.push(`<h1>Clear chat</h1>
${chain(
  step('<b>clearChat()</b>: <span class="m">shownFrom = messages.length</span>', 'chat.js:232-237'),
  step('renderChat: nothing to show, so the empty view, with:', 'chat.js:184'),
  step('"Chat cleared from the screen. The assistant still remembers 6 earlier messages. Press Clear memory to make it forget."', 'chat.js:149-151')
)}`);

P.push(`<h1>Forget</h1>
${chain(
  step('under an answer: <b>forgetPair(j)</b>', 'chat.js:212'),
  step('pairStart: the answer and the user message right before it', 'chat.js:195'),
  step('removeMessages: <span class="m">messages.splice(from, count)</span>; shownFrom moved to match', 'chat.js:199-202'),
  step('the memory bar drops by an estimate: removed characters ÷ 4', 'chat.js:203-208')
)}
<p class="r soft" style="margin-top:10px">Why pairs: an answer kept without its question, or the reverse, confuses the model (comment, chat.js:194).</p>`);

P.push(`<h1>Forget above</h1>
${chain(
  step('<b>forgetAbove(j)</b>', 'chat.js:218'),
  step('a window asks: "Forget everything above?" with Cancel and Forget', 'askConfirm, ui.js:58'),
  step('Forget ' + right + ' removeMessages(0, start): every message before this question', 'chat.js:228')
)}`);

P.push(`<h1>Clear memory</h1>
${chain(
  step('<b>clearMemory()</b>: a window asks "Clear memory?"', 'chat.js:240-246'),
  step('a <b>new</b> conversation that keeps only the draft:<br><span class="m">fresh = newConvo(c.draft)</span>', 'chat.js:248'),
  step('it replaces the old one in the Map for this page', 'chat.js:250-251'),
  step('the empty view: "Memory cleared. The assistant has forgotten the previous conversation. ..."', 'chat.js:152')
)}
<p class="r" style="margin-top:10px">Why a new object, not emptying the old: a late reply goes into the old one and cannot land in the new chat.</p>`);

P.push(prob(`With Ollama, the AI no longer knows what you said earlier.`,
  `The request was longer than the window. Ollama cuts the oldest part without an error.`,
  `The memory bar says "Memory full". Press Forget above or Clear memory.`));

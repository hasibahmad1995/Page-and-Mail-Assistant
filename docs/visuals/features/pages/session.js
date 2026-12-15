const P = [];

P.push(start('One chat per page', ['chat', 'draft'], `
  <p class="r">Each page has its own chat and its own draft. Switch to another tab: the panel shows that page's chat. Come back: the first one is still there.</p>
  <p class="r soft">src/page.js, src/state.js, src/sidepanel.js</p>`));

P.push(`<h1>Where they are kept</h1>
<p class="r"><span class="m">state.convos</span>: a Map (a lookup table).</p>
<div class="rows" style="margin-top:10px;gap:6px">
  ${kv('key', 'the page\'s address without the # part')}
  ${kv('value', 'that page\'s conversation: messages, shownFrom, draft, token counts, undo (newConvo, state.js:19)')}
</div>
<div class="box r" style="margin-top:12px">
  <p class="m">"https://jobs.fi/123" → { messages: 4, draft: ... }</p>
  <p class="m">"https://uni.fi/phd" &nbsp;→ { messages: 0, draft: empty }</p>
</div>
<p class="r" style="margin-top:10px"><span class="m">state.convo</span> = the one shown now.</p>`);

P.push(`<h1>Why without the #</h1>
<p class="r"><span class="m">https://uni.fi/phd#apply</span> and <span class="m">https://uni.fi/phd</span> are the same page. The # part only jumps to a place in it.</p>
<p class="r" style="margin-top:12px">pageKey removes it:</p>
<p class="r m" style="margin-top:6px">const x = new URL(u); x.hash = ""; return x.href;</p>
<p class="r soft" style="margin-top:8px">page.js:50</p>`);

P.push(`<h1>Switching tabs</h1>
${chain(
  step('you click another tab ' + right + ' Edge fires <span class="m">chrome.tabs.onActivated</span>', 'sidepanel.js:73'),
  step('scheduleLoad(): wait 300 ms', 'page.js:127'),
  step('loadPage(): read the tab; key = pageKey(url)', 'page.js:85'),
  step('no conversation for this key? make one:<br><span class="m">state.convos.set(key, newConvo())</span>', 'page.js:88-90'),
  step('<span class="m">state.convo</span> = the conversation for this key', 'page.js:91-93'),
  step('it changed? renderChat() and showDraft() draw its chat and draft', 'page.js:103')
)}`);

P.push(`<h1>A link in the same tab</h1>
<p class="r">Clicking a link changes the page but not the tab. Edge fires <span class="m">chrome.tabs.onUpdated</span> several times while it loads.</p>
<p class="r" style="margin-top:10px">The listener reacts only when <span class="m">status</span> is <span class="m">"complete"</span> and the tab is the one in front (sidepanel.js:74-76). Then the same steps run.</p>
<p class="r" style="margin-top:10px">New address ${right} new key ${right} new conversation.</p>`);

P.push(`<h1>How long it lasts</h1>
<p class="r"><span class="m">state</span> lives only in the panel's memory while it is open.</p>
<div class="rows" style="margin-top:12px;gap:8px">
  ${kv('gone when the panel closes', 'every chat and every draft')}
  ${kv('kept', 'settings, saved info, files: they are in <span class="m">chrome.storage.local</span>')}
</div>
<p class="r soft" style="margin-top:12px">Help says it too: "The chat is forgotten when the panel closes."</p>`);

P.push(`<h1>A reply that arrives late</h1>
<p class="r">sendMessage keeps the conversation at the start: <span class="m">const convo = state.convo</span> (send.js:16).</p>
<p class="r" style="margin-top:10px">You switch tabs while waiting. The reply is still added to <b>that</b> convo, and shown only if <span class="m">state.convo === convo</span> (send.js:33, 44).</p>
<p class="r" style="margin-top:10px">So a reply never lands in another page's chat.</p>`);

P.push(prob(`Two tabs show the same chat.`,
  `Both show the same address, so they have the same key and share one conversation.`,
  `This is how it works now. Only the # part is ignored; any other difference in the address makes a new chat.`));

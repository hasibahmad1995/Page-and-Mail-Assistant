const P = [];

P.push(start('Reading the page', ['title', 'reload', 'emails'], `
  ${kv('When', 'the panel opens; you switch tabs; a tab finishes loading; you press ↻')}
  ${kv('Result', '<span class="m">state.page = { key, url, title, text, emails }</span>')}
  ${kv('Where', 'src/page.js. No AI and no server.')}`));

P.push(`<h1>The panel cannot see the tab</h1>
<p class="r">The panel is its own page. Its code cannot reach the content of the tab next to it.</p>
<p class="r" style="margin-top:12px">Edge lets an extension run one function <b>inside</b> a tab: <span class="m">chrome.scripting.executeScript</span>.</p>
<p class="r" style="margin-top:12px">Only when manifest.json allows it:</p>
<div class="rows" style="margin-top:8px;gap:6px">
  ${kv('"scripting"', 'may run code in tabs')}
  ${kv('host_permissions', '<span class="m">"http://*/*", "https://*/*"</span>: on any web page')}
</div>`);

P.push(`<h1>Step by step</h1>
${chain(
  step('<b>loadPage()</b>', 'src/page.js:55'),
  step('which tab is in front?<br><span class="m">chrome.tabs.query({ active: true, currentWindow: true })</span>', 'page.js:59'),
  step('run extractPage in that tab<br><span class="m">chrome.scripting.executeScript({ target: { tabId }, func: extractPage })</span>', 'page.js:69'),
  step('extractPage runs <b>inside the tab</b>, reads it, returns an object', 'page.js:12'),
  step('the object comes back to the panel as <span class="m">results[0].result</span>', 'page.js:80')
)}`);

P.push(`<h1>What extractPage collects</h1>
<div class="rows" style="gap:10px">
  ${kv('text', '<span class="m">document.body.innerText</span>, up to 1,000,000 characters')}
  ${kv('mailtos', 'the address of every mail link <span class="m">&lt;a href="mailto:..."&gt;</span>')}
  ${kv('title', '<span class="m">document.title</span>')}
  ${kv('url', '<span class="m">location.href</span>')}
</div>
<p class="r" style="margin-top:14px">It must be self-contained (comment, line 11): it runs in the tab, so it cannot use the panel's other functions or variables.</p>`);

P.push(`<h1>innerText</h1>
<p class="r">The text of an element as it shows on screen: visible text only, with line breaks between blocks.</p>
<p class="r" style="margin-top:10px">No HTML tags, no hidden parts, no pictures. <span class="m">document.body</span> = the whole visible page.</p>
<div class="box r" style="margin-top:14px">
  <p class="m">&lt;h2&gt;Data Engineer&lt;/h2&gt;<br>&lt;p&gt;Apply by &lt;b&gt;1 Dec&lt;/b&gt;&lt;/p&gt;</p>
  <p style="margin-top:6px">${right} <span class="m">"Data Engineer\\nApply by 1 Dec"</span></p>
</div>
<p class="r soft" style="margin-top:10px">\\n = a line break.</p>`);

P.push(`<h1>Back in the panel</h1>
${chain(
  step('the text, without spaces at the start and end', 'page.js:84'),
  step('key = the address without the # part', 'pageKey, page.js:50'),
  step('emails = findEmails(text, mailtos)', 'see "Finding email addresses"'),
  step('<span class="m">state.page = { key, url, title, text, emails }</span>', 'page.js:86'),
  step('this page\'s conversation is picked', 'see "One chat per page"'),
  step('the title, the emails line and the status line are filled', 'page.js:95-101')
)}`);

P.push(`<h1>The status line</h1>
<p class="r"><span class="m">"12,345 characters read"</span></p>
<p class="r" style="margin-top:10px">showPageStatus asks the server <span class="m">/page-plan</span> how much of it would be sent. If less, it adds:</p>
<p class="r" style="margin-top:8px">"; the first 8,000 are used (the model's context window is full)" or "(max page size in Settings)"</p>
<p class="r" style="margin-top:10px">Under 200 characters: "Very little text: wait for the page to finish loading and press ↻ ..."</p>
<p class="r soft" style="margin-top:8px">page.js:108</p>`);

P.push(`<h1>Only the newest read counts</h1>
<p class="r">Every loadPage adds 1 to <span class="m">state.loadToken</span> and keeps that number.</p>
<p class="r" style="margin-top:10px">You switch tabs quickly: read 1 starts, read 2 starts, read 1 returns late. Its number is no longer the newest, so it is dropped (page.js:78).</p>
<p class="r" style="margin-top:10px">And <span class="m">scheduleLoad</span> waits 300 ms before reading, so a burst of tab events makes one read (page.js:127).</p>`);

P.push(prob(`"This tab can't be read (browser pages, add-on stores and PDFs are blocked). Open the web page itself, then press ↻."`,
  `executeScript was refused. Edge does not let extensions run code on edge:// pages, the add-on store or its PDF viewer.`,
  `Open the web page itself. For a PDF, the page that links to it.`));

P.push(prob(`"Very little text: wait for the page to finish loading and press ↻, or open the posting on its own page."`,
  `The page builds its text after loading and was read too early, or the text is inside a frame or behind a login.`,
  `Wait, then press ↻. Or open the posting on its own page.`));

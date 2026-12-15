const P = [];

P.push(`<h1>Call chain: reading the page</h1>
${say("How the panel gets the text and the email addresses of the tab in front of you.")}
<div class="box rows">
  ${kv('Starts', 'you switch tabs (or init, or ↻)')}
  ${kv('Ends', 'state.page is set; the title, addresses and status are shown')}
</div>
${tree(`listener: chrome.tabs.onActivated        sidepanel.js:73
└─ scheduleLoad()                         page.js:127
    └─ (300 ms later) loadPage()          page.js:55
        ├─ chrome.tabs.query(...)
        ├─ chrome.scripting.executeScript(...)
        │   └─ extractPage()   in the tab  page.js:12
        ├─ pageKey(url)                   page.js:50
        ├─ findEmails(text, mailtos)      page.js:33
        │   └─ emailsIn(s)                page.js:27
        ├─ newConvo()                     state.js:19
        ├─ renderChat(), showDraft()
        └─ showPageStatus()               page.js:108
            └─ post("/page-plan", ...) ─▶ plan(req)  main.py:93`)}`);

P.push(`<h1>1. scheduleLoad()</h1>
${say("When you switch tabs, the panel waits 0.3 seconds before reading. If you switch again in that time, it only reads the last tab.")}
${fn('function scheduleLoad()', 'page.js:127', `
  ${kv('async', 'no')}
  ${kv('parameters', 'none. Edge passes info about the tab; it is ignored.')}
  ${kv('variables', '<span class="m">loadTimer</span>: outside the function, so it survives between calls')}
  ${kv('does', '<span class="m">clearTimeout(loadTimer)</span>: cancels a read still waiting<br><span class="m">loadTimer = setTimeout(loadPage, 300)</span>: read in 300 ms')}
  ${kv('returns', 'nothing')}`)}
${pass('300 ms with no new tab event')}
${nx('loadPage()')}`);

P.push(`<h1>2. loadPage()</h1>
${say("This finds the tab in front of you and asks Edge to run a small reader function inside it.")}
${fn('async function loadPage()', 'page.js:55', `
  ${kv('async', 'yes')}
  ${kv('parameters', 'none')}
  ${kv('variables', '<span class="m">token</span> = ++state.loadToken, e.g. 7<br><span class="m">tab</span>, <span class="m">results</span>, <span class="m">r</span> = what came back<br><span class="m">text</span>, <span class="m">key</span>, <span class="m">next</span>, <span class="m">switched</span>')}
  ${kv('awaits', '<span class="m">chrome.tabs.query({ active: true, currentWindow: true })</span> → a list with one tab<br><span class="m">[tab] = ...</span> takes the first')}
  ${kv('returns', 'nothing')}`)}
${pass('calls with: { target: { tabId: tab.id }, func: extractPage }')}
${nx('chrome.scripting.executeScript(...)')}`);

P.push(`<h1>3. extractPage(), inside the tab</h1>
${say("This runs inside the web page itself. It copies the visible text, the title, the address, and the addresses behind mail links.")}
${fn('function extractPage()', 'page.js:12', `
  ${kv('async', 'no')}
  ${kv('runs', 'in the tab, not in the panel. It may only use its own lines.')}
  ${kv('variables', '<span class="m">raw</span> = document.body.innerText<br><span class="m">mailtos</span> = the addresses of the mail links')}
  ${kv('returns', '<span class="m">{ title: "Data Engineer at Acme", url: "https://jobs.fi/123", text: raw (≤ 1,000,000), truncated: false, mailtos: ["jobs@acme.fi"] }</span>')}`)}
${pass('Edge copies it back to the panel')}
<p class="r"><span class="m">results</span> = <span class="m">[{ result: that object }]</span>: a list, one entry per frame the code ran in. Here only the page itself. <span class="m">r = results[0].result</span> (page.js:80)</p>`);

P.push(`<h1>4. A stale read stops here</h1>
${say("If you switched tabs while this read was waiting, its result is old, so it is thrown away.")}
<p class="r m">if (token !== state.loadToken) return;</p>
<p class="r" style="margin-top:10px">Another loadPage started while this one waited: state.loadToken is now 8, this token is 7. This read is dropped (page.js:78).</p>`);

P.push(`<h1>5. pageKey(u), findEmails(text, mailtos)</h1>
${say("The page's address is cleaned to make a name for this page's chat. Then the email addresses are picked out of the text.")}
${fn('function pageKey(u)', 'page.js:50', `
  ${kv('parameter', '<span class="m">u</span> = "https://jobs.fi/123#apply"')}
  ${kv('variables', '<span class="m">x</span> = new URL(u); then <span class="m">x.hash = ""</span>')}
  ${kv('returns', '"https://jobs.fi/123"')}`)}
${fn('function findEmails(text, mailtos)', 'page.js:33', `
  ${kv('parameters', '<span class="m">text</span> = the page text; <span class="m">mailtos</span> = ["jobs@acme.fi"]')}
  ${kv('variables', '<span class="m">out</span> = the list; <span class="m">seen</span> = a Set of lower-case addresses; <span class="m">add</span> = a small function inside; <span class="m">d</span> = a decoded link')}
  ${kv('calls', 'emailsIn(s) for each link and for the text → matches of EMAIL_RE, without image names')}
  ${kv('returns', '<span class="m">out.slice(0, 10)</span> → ["jobs@acme.fi"]')}`)}`);

P.push(`<h1>6. state.page and the conversation</h1>
${say("The page is stored, and this page's own chat is picked, or a new empty one is made.")}
<div class="chain">
  <div class="r"><span class="m">state.page = { key, url, title, text, emails }</span> <span class="m soft">page.js:86</span></div>
  ${pass('no conversation for this key yet')}
  <div class="r"><span class="m">state.convos.set(key, newConvo())</span></div>
  ${pass('')}
  <div class="r"><span class="m">next = state.convos.get(key)</span>; <span class="m">switched = state.convo !== next</span>; <span class="m">state.convo = next</span></div>
  ${pass('switched is true')}
  <div class="r">renderChat(); showDraft() <span class="m soft">page.js:103</span></div>
</div>
${fn('function newConvo(draft)', 'state.js:19', `
  ${kv('returns', '<span class="m">{ messages: [], shownFrom: 0, draft: empty, promptTokens: null, usedTokens: null, undo: null }</span>')}`)}`);

P.push(`<h1>7. showPageStatus()</h1>
${say("The panel asks the server how much of the page fits, and shows “12,345 characters read” under the title.")}
${fn('async function showPageStatus()', 'page.js:108', `
  ${kv('async', 'yes')}
  ${kv('variables', '<span class="m">p</span> = state.page; <span class="m">c</span> = state.convo; <span class="m">token</span>; <span class="m">status</span> = "12,345 characters read"; <span class="m">plan</span>')}
  ${kv('awaits', '<span class="m">post("/page-plan", requestContext(c))</span> → plan')}
  ${kv('server', 'plan(req: Context), main.py:93 → page_plan(req, "chat") → <span class="m">PagePlan(limit=30000, by_window=False)</span>')}
  ${kv('JSON back', '<span class="m">{"limit": 30000, "byWindow": false}</span>')}
  ${kv('ends', '12,345 &lt; 30,000: nothing added → setStatus("12,345 characters read")')}`)}`);

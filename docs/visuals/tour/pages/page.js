const P = [];

P.push(`<h1>src/page.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>8: extractPage, emailsIn, findEmails, pageKey, loadPage, showPageStatus, scheduleLoad, noPageNotice</span></div>
  <div class="kv r"><b>Variables:</b><span>4: EMAIL_RE, BAD_TLD, statusToken, loadTimer</span></div>
  <div class="kv r"><b>Imports:</b><span>from state, server, ui, chat, draft</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it reads the web page in the current tab and picks that page's conversation.</p>`);

P.push(`<h1>loadPage(): reading the tab</h1>
<div class="chain">
  <div class="r">1. ask Edge which tab is in front <span class="m soft">chrome.tabs.query</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">2. run <span class="m">extractPage</span> inside that tab <span class="m soft">chrome.scripting.executeScript</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">3. get back: title, address, text, mailto links</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">4. find the email addresses</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">5. pick (or create) this page's conversation</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">6. show the title, the "Emails found" line, the status line</div>
</div>`);

P.push(`<h1>extractPage runs inside the web page</h1>
<p class="r">The panel cannot see the web page's text directly. So Edge copies the function <span class="m">extractPage</span> into the page and runs it there.</p>
<p class="r" style="margin-top:12px">It reads <span class="m">document.body.innerText</span>: the page's text as shown on screen, without HTML tags and without hidden parts. At most 1,000,000 characters.</p>
<p class="r" style="margin-top:12px">It also collects every <span class="m">mailto:</span> link.</p>
<p class="r" style="margin-top:12px">Because it runs in another place, it must not use anything else from page.js. It returns one plain object.</p>`);

P.push(`<h1>Finding email addresses</h1>
<p class="r"><b>Regex</b> (regular expression): a pattern that describes text to search for.</p>
<p class="r" style="margin-top:10px"><span class="m">EMAIL_RE</span> finds text shaped like <span class="m">name@domain.ab</span>.</p>
<div class="rows" style="margin-top:12px;gap:6px">
  <p class="r">1. mailto links first, then the page text</p>
  <p class="r">2. drop file names like <span class="m">logo@2x.png</span> <span class="soft">(BAD_TLD)</span></p>
  <p class="r">3. drop duplicates, ignoring capital letters</p>
  <p class="r">4. keep at most 10</p>
</div>
<p class="r" style="margin-top:12px">Disguised addresses like <span class="m">anna [at] uni [dot] fi</span> are not counted. They never go into To by themselves.</p>`);

P.push(`<h1>One conversation per page</h1>
<div class="chain">
  <div class="r"><span class="m">pageKey(url)</span>: the address without its <span class="m">#part</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">key already in <span class="m">state.convos</span>? ${right} use that conversation</div>
  <div class="r">not yet? ${right} create one with <span class="m">newConvo()</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r"><span class="m">state.convo</span> = that conversation</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">it changed? ${right} redraw the chat and the draft box</div>
</div>
<p class="r soft" style="margin-top:12px">Example: <span class="m">nordwind.example/jobs/42#apply</span> and <span class="m">nordwind.example/jobs/42</span> share one conversation.</p>`);

P.push(`<h1>Only the newest read counts</h1>
<p class="r">Reading a page takes a moment. If you switch tabs quickly, two reads can run at the same time.</p>
<p class="r" style="margin-top:12px">Each read adds 1 to <span class="m">state.loadToken</span> and remembers its own number.</p>
<p class="r" style="margin-top:12px">When it gets its result, it compares: is my number still the newest? If not, a newer read started, and this one stops without showing anything.</p>
<p class="r" style="margin-top:12px"><span class="m">scheduleLoad</span> also waits 300 ms and restarts that wait on every new tab event. Many events in a row cause one read.</p>`);

P.push(`<h1>The status line</h1>
<p class="r"><span class="m">showPageStatus</span> writes the line under the page title:</p>
<div class="rows" style="margin-top:12px;gap:6px">
  <p class="r">"12,345 characters read"</p>
  <p class="r">it asks the server <span class="m">/page-plan</span> how much of it fits</p>
  <p class="r">too much? it adds "; the first 30,000 are used (max page size in Settings)" or "(the model's context window is full)"</p>
  <p class="r">under 200 characters? it adds "Very little text: wait for the page to finish loading ..."</p>
</div>`);

P.push(prob(`"This tab can't be read (browser pages, add-on stores and PDFs are blocked)."`,
  `Edge does not let extensions run code on its own pages (edge://...), the add-on store, or its PDF viewer. Step 2 failed.`,
  `Open the normal web page of the posting, then press ↻.`));

P.push(prob(`"No email address found on the page." But you can see one.`,
  `The address is disguised ("[at]"), is a picture, or sits inside a frame of the page. innerText does not include the text inside frames.`,
  `Type the address into the chat or into To yourself.`));

P.push(prob(`Status says "Very little text".`,
  `The page was read before it finished loading, or the posting is inside a frame.`,
  `Wait, then press ↻. Or open the posting on its own page.`));

const P = [];

P.push(start('Finding email addresses', ['emails', 'to'], `
  <p class="r"><b>Your question:</b> if the page is not in the AI's memory, how is the address found?</p>
  <div class="box r"><b>Not by the AI.</b> Code in the panel finds the addresses with a pattern, when the page is read. The AI only receives the finished list.</div>
  <p class="r soft">src/page.js: findEmails (line 33)</p>`));

P.push(`<h1>Two sources</h1>
<div class="rows" style="gap:16px">
  <div class="def r"><b>1. mail links</b><span class="what">every link like <span class="m">&lt;a href="mailto:anna@uni.fi?subject=PhD"&gt;</span>. extractPage keeps the part after "mailto:" and before "?".<br><span class="soft">The address may be hidden behind a word like "Contact".</span></span></div>
  <div class="def r"><b>2. the text</b><span class="what">every piece of the page's innerText that matches the pattern <span class="m">EMAIL_RE</span>.</span></div>
</div>
<p class="r soft" style="margin-top:12px">src/page.js:14-15 (links), 8 (pattern)</p>`);

P.push(`<h1>The pattern, piece by piece</h1>
<p class="r m">[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}</p>
<div class="rows" style="margin-top:12px;gap:8px">
  <div class="def r"><span class="m">[A-Za-z0-9._%+-]+</span><span class="what">one or more letters, digits or . _ % + - ${right} "anna.virtanen"</span></div>
  <div class="def r"><span class="m">@</span><span class="what">the @ sign</span></div>
  <div class="def r"><span class="m">[A-Za-z0-9-]+</span><span class="what">the first part of the domain ${right} "cs"</span></div>
  <div class="def r"><span class="m">(?:\\.[A-Za-z0-9-]+)*</span><span class="what">more ".part"s, zero or more ${right} ".uni"</span></div>
  <div class="def r"><span class="m">\\.[A-Za-z]{2,}</span><span class="what">a dot and 2 or more letters at the end ${right} ".fi"</span></div>
</div>
<p class="r" style="margin-top:10px">Together: <span class="m">anna.virtanen@cs.uni.fi</span>. The flag <span class="m">g</span> finds every match, not only the first.</p>`);

P.push(`<h1>Cleaning the list</h1>
${chain(
  step('mail links first, decoded: <span class="m">anna%40uni.fi</span> ' + right + ' <span class="m">anna@uni.fi</span>', 'decodeURIComponent, page.js:43'),
  step('then the matches in the text', 'page.js:46'),
  step('drop matches ending in .png .jpg .gif .svg .webp .css .js<br><span class="soft">"logo@2x.png" fits the pattern but is an image name</span>', 'BAD_TLD, page.js:9, 28'),
  step('drop repeats, ignoring capitals: Anna@Uni.fi = anna@uni.fi', 'page.js:36-40'),
  step('keep the first 10', 'page.js:47')
)}`);

P.push(`<h1>Not found, on purpose</h1>
<p class="r"><span class="m">anna [at] uni [dot] fi</span> does not fit the pattern, so it is not taken.</p>
<p class="r" style="margin-top:12px">Until 10 Nov, a decoder turned such text into addresses. It knew only English, German and French words, so Finnish and Swedish forms failed. It was removed (CHANGELOG).</p>
<p class="r" style="margin-top:12px">Now only real addresses go into To by themselves. The AI still sees the disguised text on the page and can explain it in the chat.</p>`);

P.push(`<h1>Where the list goes</h1>
<div class="rows" style="gap:12px">
  ${kv('1. on screen', '"Emails found: anna@uni.fi" under the title <span class="soft m">page.js:96</span>')}
  ${kv('2. To buttons', 'while To is empty: "Found on the page:" and one button per address <span class="soft m">draft.js:129</span>')}
  ${kv('3. every request', 'sent to the server as <span class="m">page.emails</span> <span class="soft m">server.js:27</span>')}
  ${kv('4. the AI', 'one line in its instructions: "Contact addresses of the employer or recipient found on this page (not the user\'s own): ..." <span class="soft m">prompts.py:161</span>')}
</div>`);

P.push(`<h1>The AI writes To, the server checks it</h1>
${chain(
  step('the AI\'s email has a line <span class="m">To: ...</span>', ''),
  step('allowed = the page\'s addresses + any address you typed in the chat', 'checked_draft, email_parse.py:78-80'),
  step('the AI\'s address is allowed ' + right + ' keep it', ''),
  step('not allowed (made up, or decoded from "[at]") ' + right + ' the old To, or the page\'s address if there is exactly one, else empty', 'email_parse.py:83-86')
)}
<p class="r soft" style="margin-top:10px">Why not take the first address? It once sent an application to a privacy@ address (comment, line 77).</p>`);

P.push(`<h1>So, is the page in the AI's memory?</h1>
<p class="r"><b>Memory</b> in this app = the list of chat messages, <span class="m">convo.messages</span>. The page is not in it.</p>
<p class="r" style="margin-top:12px">The page text and the address list are sent again with <b>every</b> request, inside the first message (the instructions). The AI sees them each time and keeps nothing between requests.</p>
<p class="r soft" style="margin-top:12px">Step by step: "What the AI receives".</p>`);

P.push(prob(`"No email address found on the page." But you can see one.`,
  `It is a picture, written as "[at]", inside a frame, or shown only after a click ("show email").`,
  `Click to show it, then press ↻. Or type it into To. An address you type in the chat is also allowed.`));

const P = [];

P.push(start('Gmail, mail app, Copy', ['gmail', 'mailapp', 'copy'], `
  <p class="r">The assistant never sends an email by itself. These three buttons hand the draft to you.</p>
  <p class="r soft">src/draft.js:191-221</p>`));

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>URL parameters</b><span class="what">values in an address after "?": <span class="m">?to=anna@uni.fi&amp;su=Hello</span>. Each is name=value; &amp; separates them.</span></div>
  <div class="def r"><b>encodeURIComponent</b><span class="what">writes characters that have a meaning in addresses as codes: space ${right} %20, @ ${right} %40, &amp; ${right} %26, line break ${right} %0A. So a body with "&amp;" cannot break the address.</span></div>
</div>`);

P.push(`<h1>Open in Gmail</h1>
${chain(
  step('Body empty? "The draft is empty."', 'draft.js:193'),
  step('<span class="m">https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=...&amp;su=...&amp;body=...</span><br>each part encoded', 'draft.js:194-195'),
  step('longer than 7,000 characters? "Long draft: Gmail may cut it off. Use Copy if so."', 'draft.js:196'),
  step('<span class="m">chrome.tabs.create({ url })</span>: a new tab with Gmail\'s new-email window, filled in', 'draft.js:197')
)}`);

P.push(`<h1>Open in mail app</h1>
${chain(
  step('<span class="m">mailto:anna%40uni.fi?subject=...&amp;body=...</span>', 'draft.js:203-204'),
  step('line breaks become \\r\\n, as mail programs expect', ''),
  step('a hidden link with this address is made, clicked and removed', 'draft.js:205-209'),
  step('Windows opens your default mail program with the draft', '')
)}`);

P.push(`<h1>Copy</h1>
${chain(
  step('one text: <span class="m">"To: ...\\nSubject: ...\\n\\n" + body</span>', 'draft.js:214'),
  step('<span class="m">navigator.clipboard.writeText(text)</span>', 'draft.js:216'),
  step('"Copied." or "Copy failed. Select the text and copy it by hand."', 'draft.js:217-219')
)}`);

P.push(prob(`Open in mail app does nothing.`,
  `Windows has no default program for mailto: links.`,
  `Windows Settings → Apps → Default apps → choose one for "MAILTO". Or use Gmail or Copy.`));

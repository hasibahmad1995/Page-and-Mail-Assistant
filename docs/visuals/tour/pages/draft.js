const P = [];

P.push(`<h1>src/draft.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>16: moveToDraft, draftParts, showDraft, renderChecks, renderPhrases, scheduleChecks, showFactNote, showReplacedNote, renderToPick, replaceDraft, undoDraft, clearDraft, enc, openGmail, openMailApp, copyDraft</span></div>
  <div class="kv r"><b>Variables:</b><span>2: checkToken, checkTimer</span></div>
  <div class="kv r"><b>Imports:</b><span>from state, ui, server</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> everything in the Email draft box: showing it, the checks under it, Undo, and sending.</p>`);

P.push(`<h1>Where the draft lives</h1>
<p class="r">In two places at once:</p>
<div class="rows" style="margin-top:12px">
  <div class="kv r"><b>data</b><span><span class="m">state.convo.draft</span> = { to, subject, body }</span></div>
  <div class="kv r"><b>screen</b><span>the To, Subject and Body boxes</span></div>
</div>
<div class="rows" style="margin-top:14px;gap:8px">
  <p class="r"><span class="m">draftParts()</span> reads the boxes.</p>
  <p class="r"><span class="m">showDraft()</span> writes the data into the boxes.</p>
  <p class="r">Each key you press in a box copies the boxes into the data (sidepanel.js lines 57-59).</p>
</div>`);

P.push(`<h1>The checks while you type</h1>
<div class="chain">
  <div class="r">you type in Body</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">wait until you stop for 300 ms <span class="m soft">scheduleChecks</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">send the body to the server <span class="m">/check</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="fork">
    <div class="r">machine-sounding phrases ${right} buttons; a click selects the phrase in Body</div>
    <div class="r">names or codes found only in your old cover letters ${right} ⚠ line</div>
  </div>
</div>
<p class="r soft" style="margin-top:10px">checkToken: only the newest result is shown. No server: no checks and no notice.</p>`);

P.push(`<h1>Picking the recipient</h1>
<p class="r">While To is empty and the page has addresses, <span class="m">renderToPick</span> shows them as buttons under To:</p>
<p class="r" style="margin-top:10px">"Found on the page:" <span class="m">jobs@nordwind.example</span></p>
<p class="r" style="margin-top:12px">A click puts that address into To and hides the buttons.</p>`);

P.push(`<h1>Undo</h1>
<p class="r">When a new draft replaces a non-empty one, the old one is stored in <span class="m">convo.undo</span> (<span class="m">replaceDraft</span>). Humanize stores its report there too.</p>
<p class="r" style="margin-top:12px">Undo brings the old draft back.</p>
<p class="r" style="margin-top:12px">If you edited the new draft by hand since then, Undo would lose those edits. So it needs a second click: the first click changes the label to "Click again to confirm" for 3 seconds.</p>
<p class="r soft" style="margin-top:10px">Clear draft and Move to draft box use the same two-click rule (<span class="m">confirmClick</span> in ui.js).</p>`);

P.push(`<h1>Sending the email</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>Open in Gmail</b><span class="what">opens a Gmail address with To, Subject and Body in it. <span class="m">encodeURIComponent</span> turns spaces and line breaks into codes like <span class="m">%20</span> so they fit in an address. Over 7,000 characters: a warning that Gmail may cut it.</span></div>
  <div class="def r"><b>Open in mail app</b><span class="what">clicks a <span class="m">mailto:</span> link, which opens Windows' default mail program.</span></div>
  <div class="def r"><b>Copy</b><span class="what">puts "To: ... Subject: ... body" on the clipboard.</span></div>
</div>
<p class="r soft" style="margin-top:12px">Nothing is sent by the extension itself. You press Send in your mail program.</p>`);

P.push(`<h1>Move to draft box</h1>
<p class="r">Under an AI reply that looks like an email:</p>
<div class="chain" style="margin-top:10px">
  <div class="r">send the reply text to the server <span class="m">/email-from-text</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">the server takes the email out and checks To, as for any draft</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">into the draft box <span class="soft">(a second click if a draft is already there)</span></div>
</div>`);

P.push(prob(`Gmail opens, but the email is cut off.`,
  `The whole email travels inside the address, and long addresses get cut.`,
  `Use Copy and paste it into Gmail.`));

P.push(prob(`"Open in mail app" does nothing.`,
  `Windows has no default mail program set for mailto links.`,
  `Windows Settings → Default apps. Or use Copy.`));

P.push(prob(`"⚠ Only in your old cover letters: ..." under the draft.`,
  `A name or code from an old letter is in this email, and it is not on the page, in your saved info or in your CV.`,
  `Check that it belongs in this email. The check is in server/checks.py.`));

P.push(prob(`No phrase buttons appear, even on a stiff draft.`,
  `The /check request failed (server not running), or no listed phrase is in the text.`,
  `The server window. The phrase list is in server/humanize.py.`));

const P = [];

P.push(`<h1>src/ui.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>11: setNotice, clearNotice, showError, setStatus, setDraftStatus, setBusy, autoGrow, confirmClick, askConfirm, showView, toggleView</span></div>
  <div class="kv r"><b>Variables:</b><span>3: noticeKind, armTimers, VIEWS</span></div>
  <div class="kv r"><b>Imports:</b><span>$ and state (state.js), friendlyError (server.js)</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> small screen parts that many files use: notices, status lines, busy, confirm clicks, views.</p>`);

P.push(`<h1>Notices</h1>
<p class="r">One notice line at a time. <span class="m">setNotice(kind, text)</span> shows it and remembers its kind: page, server, setup, request or file.</p>
<p class="r" style="margin-top:12px"><span class="m">clearNotice(kinds)</span> hides it only if its kind is in the list.</p>
<p class="r" style="margin-top:12px">Example: reading a page clears only a "page" notice. A "setup" error about your API key stays until you fix Settings.</p>
<p class="r" style="margin-top:12px"><span class="m">showError(e)</span>: gets the plain text from friendlyError, shows it, and opens Settings when the error is about settings.</p>`);

P.push(`<h1>setBusy(): one request at a time</h1>
<p class="r"><span class="m">setBusy(true)</span> sets <span class="m">state.busy</span> and disables 6 buttons: Send, Draft email, Clear chat, Clear memory, Clear draft, Humanize.</p>
<p class="r" style="margin-top:12px">Disabled buttons are grey and cannot be clicked.</p>
<p class="r" style="margin-top:12px"><span class="m">setBusy(false)</span> turns them back on.</p>`);

P.push(`<h1>Two ways to confirm</h1>
<div class="rows" style="gap:16px">
  <div class="def r"><b>confirmClick(btn, label)</b><span class="what">the first click changes the button's text to "Click again to confirm". A second click within 3 seconds confirms. After 3 seconds the label returns.<br><span class="soft">Used for Clear draft, Undo after edits, Remove file, Delete saved info, replacing a draft.</span></span></div>
  <div class="def r"><b>askConfirm(title, text, okLabel)</b><span class="what">opens the confirm window. Gives back true if you press the OK button.<br><span class="soft">Used for Clear memory and Forget above.</span></span></div>
</div>`);

P.push(`<h1>Views</h1>
<p class="r"><span class="m">showView(name)</span> sets <span class="m">data-view</span> on the page to chat, settings, saved or help. CSS in sidepanel.html shows the matching part.</p>
<p class="r" style="margin-top:12px">It also marks the header button of that view as pressed.</p>
<p class="r" style="margin-top:12px"><span class="m">toggleView(name)</span>: press a header button to open its view; press it again to go back to the chat.</p>
<p class="r" style="margin-top:12px"><span class="m">autoGrow()</span>: the text box grows with your text, up to a maximum height, then scrolls.</p>`);

P.push(prob(`Settings opens by itself after an error.`,
  `The error was about settings (for example a wrong API key), so it has openSettings = true.`,
  `Fix the setting named in the notice and press Save.`));

P.push(prob(`A notice does not go away.`,
  `What you did only clears notices of another kind.`,
  `Press × on the notice. Code: clearNotice, line 12.`));

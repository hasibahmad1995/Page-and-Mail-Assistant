const P = [];

P.push(start('Checks under the draft', ['topick', 'body', 'checks'], `
  <p class="r">While you type in Body, two lines can appear under it: machine-sounding phrases, and ⚠ words that are only in your old cover letters.</p>
  <p class="r">While To is empty: the page's addresses as buttons.</p>`));

P.push(`<h1>From a key press to the check</h1>
${chain(
  step('you type in Body', ''),
  step('the draft of this page is updated from the boxes', 'draftParts, sidepanel.js:57-59'),
  step('scheduleChecks(): wait until 300 ms pass without a key', 'draft.js:104'),
  step('renderChecks(): <span class="m">post("/check", { body, context })</span>', 'draft.js:50-58'),
  step('context (page, files, chat) only when you have cover letters: only the letter check needs it', 'draft.js:53, 58')
)}`);

P.push(`<h1>In the server: /check</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>machine_phrases(body)</b><span class="what">43 fixed patterns, English and German: "I am writing to express my interest", "pivotal", "delve", the long dash — ... Each one found is returned once. <span class="soft m">humanize.py:27, 77</span></span></div>
  <div class="def r"><b>letter_leaks(body, context)</b><span class="what">names and codes from your old letters that appear in the new body. <span class="soft m">checks.py:18</span></span></div>
</div>
<p class="r soft" style="margin-top:12px">The phrase list is a fixed word list.</p>`);

P.push(`<h1>The phrase buttons</h1>
<p class="r">"2 phrases often sound machine-written (click to find them):" and one button per phrase (draft.js:70).</p>
${chain(
  step('you click "pivotal"', ''),
  step('the Body text is searched for it, ignoring capitals', 'draft.js:86'),
  step('it is selected: <span class="m">setSelectionRange(at, at + length)</span>', 'draft.js:89'),
  step('the box scrolls to it', 'draft.js:90-97')
)}`);

P.push(`<h1>The old-letter check</h1>
<p class="r">From each cover letter it collects:</p>
<div class="rows" style="margin-top:8px;gap:4px">
  <p class="r">· codes, links and addresses</p>
  <p class="r">· the name after the greeting ("Dear Ms Keller")</p>
  <p class="r">· capitalised words inside sentences (not in German, where every noun is capitalised)</p>
</div>
<p class="r" style="margin-top:10px">One is shown only if it is in your new body <b>and</b> not in the page, saved info, CV, instructions or your chat messages.</p>
<p class="r" style="margin-top:8px">"⚠ Only in your old cover letters: Siemens Energy. Check that they belong in this email."</p>`);

P.push(`<h1>The To buttons</h1>
<p class="r">renderToPick (draft.js:129): while To is empty and the page has addresses, "Found on the page:" and one button per address.</p>
<p class="r" style="margin-top:12px">Click ${right} To = that address, saved into this page's draft ${right} the buttons hide, because To is no longer empty.</p>`);

P.push(`<h1>Only the newest check counts</h1>
<p class="r">Each renderChecks adds 1 to <span class="m">checkToken</span>. A slow, older result is dropped (draft.js:51, 63).</p>
<p class="r" style="margin-top:12px">No server: no checks and no notice. Only a line in DevTools (draft.js:60).</p>`);

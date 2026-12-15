const P = [];

P.push(start('Humanize', ['humanize', 'body', 'undo'], `
  ${kv('You do', 'press Humanize')}
  ${kv('You get', 'the draft reworded to sound less machine-made, a note on what changed, and Undo')}`));

P.push(`<h1>In the panel</h1>
${chain(
  step('<b>humanizeDraft()</b>: Body empty? "The draft is empty. Write or draft an email first."', 'send.js:88-93'),
  step('before = the boxes as they are now, with your hand edits', 'draftParts, send.js:92'),
  step('"Humanizing..."; <span class="m">post("/humanize", requestContext(convo, before))</span>', 'send.js:95-97')
)}`);

P.push(`<h1>In the server: 5 steps</h1>
<p class="r">humanize_start: the draft, its language (en, de or unsure), and the sources: page, saved info, files, your chat messages (graph.py:208).</p>
${chain(
  step('1. <b>rewrite</b>: the AI rewrites the whole email', 'graph.py:152'),
  step('2. <b>safe_fixes</b>: code fixes what it can by itself', 'graph.py:166'),
  step('3. <b>fix_sentences</b>: the AI, one flagged sentence at a time', 'graph.py:171'),
  step('4. <b>plain_swaps</b>: code swaps the phrases still left', 'graph.py:176'),
  step('5. <b>report</b>: what changed', 'graph.py:181')
)}`);

P.push(`<h1>1. rewrite</h1>
<p class="r">The AI gets the humanize rules, your cover letters, the list of flagged phrases, and the draft.</p>
<p class="r" style="margin-top:10px">keep_frame puts your own greeting and sign-off back: models swapped "Dear" for "Hi" in testing.</p>
<p class="r" style="margin-top:10px">Its version is kept only if <b>all</b> are true:</p>
<div class="rows" style="margin-top:6px;gap:4px">
  <p class="r">· same language</p>
  <p class="r">· not more flagged phrases than before</p>
  <p class="r">· no fact dropped and no fact added</p>
</div>
<p class="r" style="margin-top:8px">Otherwise step 2 starts from your draft. <span class="soft m">graph.py:152-163</span></p>`);

P.push(`<h1>2. safe fixes</h1>
<p class="r">6 fixed replacements, no AI (humanize.py:94):</p>
<div class="rows" style="margin-top:10px;gap:6px">
  <p class="r">· "I hope this email finds you well" ${right} removed</p>
  <p class="r">· "Moreover, during ..." ${right} "During ..."</p>
  <p class="r">· "Thank you for your time and consideration" ${right} "Thank you for your time"</p>
  <p class="r">· "Hiermit bewerbe ich mich" ${right} "Ich bewerbe mich"</p>
  <p class="r">· the long dash — ${right} a comma</p>
</div>`);

P.push(`<h1>3. fix sentences</h1>
${chain(
  step('only the sentences that still contain a flagged phrase', 'humanize.py:249'),
  step('sent to the AI as a numbered list, with the whole email for context', ''),
  step('each new sentence is checked alone (good_sentence): one line; not much longer; fewer flagged phrases; same facts; same language', 'humanize.py:218'),
  step('passed ' + right + ' put in. Failed ' + right + ' the old sentence stays. Up to 2 tries.', '')
)}`);

P.push(`<h1>4. plain swaps, 5. report</h1>
<p class="r"><b>plain_swaps</b>: 40 fixed replacements for what is left: "leverage" ${right} "use", "showcase" ${right} "show", "I am thrilled to" ${right} "I would like to". A capital at a sentence start stays.</p>
<p class="r" style="margin-top:12px"><b>report</b>: To is never changed. Nothing changed? <span class="m">changed: false</span>. Else fact_report: what was dropped, what was added, and the phrase count before → after.</p>
<p class="r soft" style="margin-top:8px">humanize.py:205, graph.py:181-189</p>`);

P.push(`<h1>What counts as a fact</h1>
<p class="r">hard_facts (factcheck.py:13) collects:</p>
<div class="rows" style="margin-top:8px;gap:4px">
  <p class="r">· email addresses</p>
  <p class="r">· links</p>
  <p class="r">· every word with a digit: years, codes, phone parts, grades</p>
</div>
<p class="r" style="margin-top:10px"><b>dropped</b> = in the old draft, not in the new one.<br><b>added</b> = in the new one, but not in the old draft or any source.</p>
<p class="r" style="margin-top:8px">Names and whole sentences are not checked.</p>`);

P.push(`<h1>Back in the panel</h1>
${chain(
  step('not changed ' + right + ' "Nothing to change: no machine-sounding phrases were found to fix."', 'send.js:99-102'),
  step('changed ' + right + ' the new draft; <span class="m">convo.undo = { draft: before, result, report }</span>', 'send.js:103-104'),
  step('the note with Undo:<br>"Humanized. Machine-sounding phrases: 4 → 0. All numbers, links and addresses are kept."<br>or "⚠ Dropped: ..." / "⚠ Added (not in the old draft, the page or your saved info): ..."', 'showFactNote, draft.js:109')
)}`);

P.push(prob(`"⚠ Added (not in the old draft, the page or your saved info): 2025."`,
  `The AI put in a number that has no source.`,
  `Check that sentence in the body, or press Undo.`));

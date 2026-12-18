const P = [];

P.push(start('Undo and New email', ['undo', 'cleardraft'], `
  ${kv('Undo', 'appears when a draft replaced another one, or after Humanize')}
  ${kv('New email', 'empties To, Subject and Body, closes open questions; the chat stays')}`));

P.push(`<h1>What Undo keeps</h1>
<p class="r">replaceDraft (draft.js:153) runs when a new draft comes from Draft email, from the chat, or from Move to draft box:</p>
${chain(
  step('before = the old draft', ''),
  step('the new draft goes in', ''),
  step('old body had text? <span class="m">undo = { draft: before, result: new, report: null }</span>. Empty? no Undo', 'draft.js:156')
)}
<p class="r" style="margin-top:10px">Humanize sets undo too, with its report.</p>`);

P.push(`<h1>Pressing Undo</h1>
${chain(
  step('<b>undoDraft()</b>: no undo? nothing', 'draft.js:161-163'),
  step('did you edit the boxes since? compare them with undo.result', 'draft.js:164-166'),
  step('edited ' + right + ' first click only arms: "Click again to confirm"', 'confirmClick, draft.js:167'),
  step('the old draft comes back; undo is emptied', 'draft.js:169-171'),
  step('"Back to the draft from before Humanize." or "Back to your previous draft."', 'draft.js:173')
)}`);

P.push(`<h1>confirmClick: the second click</h1>
<p class="r">ui.js:45. For actions that throw something away:</p>
${chain(
  step('first click: the label becomes "Click again to confirm"; a 3-second timer starts', ''),
  step('a second click within 3 s ' + right + ' returns true: the action runs', ''),
  step('no second click ' + right + ' the label comes back; nothing happens', '')
)}
<p class="r soft" style="margin-top:10px">Used by New email, Undo after edits, Delete in Saved info, Remove for a file, Move to draft box over a draft.</p>`);

P.push(`<h1>New email</h1>
${chain(
  step('<b>clearDraft()</b>: nothing to clear (no draft, no open questions)? nothing', 'draft.js:243-248'),
  step('confirmClick', 'draft.js:249'),
  step('To, Subject, Body empty; undo emptied; question count back to 0', 'draft.js:250-253'),
  step('open question forms closed (they stay as plain text)', 'draft.js:254-255'),
  step('"Ready for a new email. The chat stays."', 'draft.js:258')
)}
<p class="r" style="margin-top:10px">This one has no Undo.</p>`);

P.push(`<h1>One step only</h1>
<p class="r">undo holds one older draft. The next replacement overwrites it.</p>
<p class="r" style="margin-top:12px">Draft email twice: Undo brings back the first draft, not the one before it.</p>`);

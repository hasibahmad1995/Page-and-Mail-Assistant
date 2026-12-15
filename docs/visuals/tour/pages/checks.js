const P = [];

P.push(`<h1>server/checks.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>1: letter_leaks</span></div>
  <div class="kv r"><b>Variables:</b><span>NOT_NAMES (greeting and title words), 3 patterns</span></div>
  <div class="kv r"><b>Imports:</b><span>regex, and from email_parse, factcheck, humanize, jscompat, prompts</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it warns when the new email contains names or codes copied from your old cover letters.</p>`);

P.push(`<h1>Why this check exists</h1>
<p class="r">Old cover letters are sent to the AI to copy your writing style.</p>
<p class="r" style="margin-top:12px">But the AI may also copy their content. A phi3 draft for one company contained "a Kafka pipeline at Siemens Energy", taken from a letter for another company.</p>`);

P.push(`<h1>letter_leaks(): how it decides</h1>
<p class="r">Runs only if you have cover letters. For each old letter:</p>
<div class="rows" style="margin-top:10px;gap:8px">
  <p class="r"><b>codes, addresses, links</b> from the letter (with a letter, @, / or -, at least 4 characters)</p>
  <p class="r"><b>names</b>: from the letter's greeting line, and capitalised words inside sentences. German letters: greeting only, because every German noun is capitalised.</p>
</div>
<p class="r" style="margin-top:12px">Each is reported if it is in the new email <b>and</b> nowhere else: not on the page, not in saved info, CV, instructions or your chat messages.</p>`);

P.push(prob(`"⚠ Only in your old cover letters: Siemens Energy ..."`,
  `That name is in the new email and appears only in an old letter.`,
  `Remove it if it belongs to the old application.`));

P.push(prob(`A warning for a name that is right for this email.`,
  `The name is not on the page or in your info, only in the old letter.`,
  `Ignore it, or add the name to Saved info.`));

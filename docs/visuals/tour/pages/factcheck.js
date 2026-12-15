const P = [];

P.push(`<h1>server/factcheck.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>3: hard_facts, fact_report, fact_sources</span></div>
  <div class="kv r"><b>Variables:</b><span>URL_RE and helper patterns</span></div>
  <div class="kv r"><b>Imports:</b><span>from email_parse, jscompat</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it checks that numbers, codes, addresses and links survive a rewrite.</p>`);

P.push(`<h1>hard_facts(): what counts as a fact</h1>
<div class="rows">
  <div class="kv r"><b>addresses</b><span><span class="m">jobs@nordwind.example</span></span></div>
  <div class="kv r"><b>links</b><span><span class="m">github.com/...</span>, with or without https://</span></div>
  <div class="kv r"><b>any word with a digit</b><span>years, codes, phone parts, grades: <span class="m">2026</span>, <span class="m">ref.da-2026-14</span>, <span class="m">52,000</span></span></div>
</div>
<p class="r" style="margin-top:12px">All lower-case, each once, in order of appearance.</p>
<p class="r soft" style="margin-top:8px">Words without digits (names, skills) are not checked here.</p>`);

P.push(`<h1>fact_report(): dropped and added</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>dropped</b><span class="what">in the old draft, missing in the new one</span></div>
  <div class="def r"><b>added</b><span class="what">in the new draft, but not in the old draft and not in any source</span></div>
</div>
<p class="r" style="margin-top:14px"><span class="m">fact_sources</span> = everything the AI may take a fact from: the page, your saved info, your files, your chat messages.</p>
<p class="r" style="margin-top:12px">A fact of 5 or more characters also counts as present if it is glued to other text, for example "Ref.DA-2026-14".</p>`);

P.push(`<h1>Where it is used</h1>
<div class="rows">
  <div class="kv r"><b>Humanize</b><span>the rewrite is kept only with nothing dropped or added; the final ⚠ note</span></div>
  <div class="kv r"><b>good_sentence</b><span>each fixed sentence keeps its facts</span></div>
  <div class="kv r"><b>checks.py</b><span>codes from old letters</span></div>
</div>`);

P.push(prob(`"⚠ Added (not in the old draft, the page or your saved info): ..." for a date you gave.`,
  `The date is written differently in the source, for example "15 December 2026" on the page and "2026-12-15" in the email.`,
  `The check compares exact text. Confirm the date is right, then ignore the note.`));

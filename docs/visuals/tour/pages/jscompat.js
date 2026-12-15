const P = [];

P.push(`<h1>server/jscompat.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>8: _translate, js_re, u16len, u16slice, u16_last_newline, js_trim, js_number, truthy_number</span></div>
  <div class="kv r"><b>Variables:</b><span>WS, LT, W and helper patterns</span></div>
  <div class="kv r"><b>Imports:</b><span>math, regex</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it makes Python treat text exactly as JavaScript did.</p>`);

P.push(`<h1>Why it is needed</h1>
<p class="r">Until 25 Nov the AI logic was JavaScript, and it was tested in that form: the 122-message test, the recipient tests, the page study.</p>
<p class="r" style="margin-top:12px">Moving to Python had to keep every decision the same. Otherwise those test results would no longer describe the code.</p>
<p class="r" style="margin-top:12px">But the two languages handle text differently in small ways.</p>`);

P.push(`<h1>The differences</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>letters</b><span class="what">in JavaScript, <span class="m">\\w</span> (a word letter) means only A-Z, a-z, 0-9, _. In Python it includes ä, é, ß.<br><span class="soft">"Müller" with \\w+: JavaScript finds "M"; Python finds "Müller".</span></span></div>
  <div class="def r"><b>spaces</b><span class="what">JavaScript's <span class="m">\\s</span> knows more space characters, like the no-break space common on web pages.</span></div>
  <div class="def r"><b>length</b><span class="what">JavaScript counts an emoji as 2. Python counts it as 1.</span></div>
  <div class="def r"><b>trim, Number()</b><span class="what">small differences in removing spaces and reading numbers.</span></div>
</div>`);

P.push(`<h1>How it fixes them</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>js_re(pattern, flags)</b><span class="what">rewrites a JavaScript pattern so Python's <span class="m">regex</span> library matches exactly the same text. Used for every pattern in the server.</span></div>
  <div class="def r"><b>u16len, u16slice</b><span class="what">length and cutting, counted the JavaScript way. Used to cut the page at the same place.</span></div>
  <div class="def r"><b>js_trim, js_number, truthy_number</b><span class="what">JavaScript's trim(), Number() and "Number(x) || default".</span></div>
</div>`);

P.push(`<h1>How it was checked</h1>
<p class="r"><span class="m">tests/history/python-move/parity.py</span> runs the old JavaScript (commit eaa81d8) and the new Python on the same inputs and compares.</p>
<div class="rows" style="margin-top:12px;gap:6px">
  <p class="r">30 prompt scenarios: identical</p>
  <p class="r">505 texts × 12 functions: identical</p>
  <p class="r">373 recorded model replies: same result</p>
</div>`);

P.push(prob(`After changing a pattern, a test result differs from before the move.`,
  `The pattern was written with Python's <span class="m">re</span>, or without js_re, so it behaves the Python way.`,
  `Write it with js_re, then rerun parity.py.`));

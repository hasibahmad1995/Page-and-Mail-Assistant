const P = [];

P.push(`<h1>src/files.js contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>4: tokensOf, addFiles, saveFiles, renderFiles</span></div>
  <div class="kv r"><b>Variables:</b><span>2: MAX_FILES = 5, fileTextTimer</span></div>
  <div class="kv r"><b>Imports:</b><span>from state, ui, memory, draft, server</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> the files in Saved info: your CVs, old cover letters and instruction files.</p>`);

P.push(`<h1>addFiles(): adding a file</h1>
<div class="chain">
  <div class="r">you pick files <span class="soft">(at most 5 in total)</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">each one goes to the server <span class="m">/files/read</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">only its <b>text</b> comes back and is kept. The file itself is not stored.</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">guess its kind, add it to the list, save the list in Edge's storage</div>
</div>`);

P.push(`<h1>Guessing the kind from the name</h1>
<div class="rows">
  <div class="kv r"><b>CV</b><span>name contains cv, resume, résumé or lebenslauf</span></div>
  <div class="kv r"><b>cover letter</b><span>letter, anschreiben or motivation</span></div>
  <div class="kv r"><b>instructions</b><span>instruction, guide, rules, style, and German equivalents</span></div>
  <div class="kv r"><b>none match</b><span>the first file is a CV, later ones are cover letters</span></div>
</div>
<p class="r" style="margin-top:12px">This is a fixed list of words, so it is only a first guess. The menu next to each file changes it.</p>`);

P.push(`<h1>Why the kind matters</h1>
<div class="rows">
  <div class="kv r"><b>CV</b><span>sent with every request</span></div>
  <div class="kv r"><b>instructions</b><span>sent with every request, and followed like your saved info</span></div>
  <div class="kv r"><b>cover letter</b><span>sent only when an email is written or humanized, for your writing style</span></div>
</div>
<p class="r soft" style="margin-top:12px">The server decides this, in server/prompts.py.</p>`);

P.push(`<h1>renderFiles(): the list</h1>
<p class="r">Each file gets one row:</p>
<div class="rows" style="margin-top:10px;gap:6px">
  <p class="r">name, and the kind menu</p>
  <p class="r">"~1,234 tokens": characters ÷ 4</p>
  <p class="r"><b>View text</b>: shows the text that was read. You can correct it by hand; it saves itself.</p>
  <p class="r"><b>Remove</b>: needs a second click</p>
</div>
<p class="r" style="margin-top:12px">If the files take more than 40% of the model's window, a line warns you.</p>`);

P.push(prob(`"... only PDF, Word (.docx) and text (.txt) files can be read."`,
  `The file type is not supported, for example .doc or .pages.`,
  `Save it as PDF or .docx first. The message comes from server/files.py.`));

P.push(prob(`"No text found in ... It may be a scanned image."`,
  `The PDF has pictures of text, not text.`,
  `Add a Word or text version instead.`));

P.push(prob(`The text under View text looks broken: missing spaces, wrong order.`,
  `Text extraction from PDFs is not perfect, especially with columns.`,
  `Correct it in the View text box, or add a .docx version.`));

P.push(prob(`"Couldn't save the files. They are used until the panel closes."`,
  `Edge's storage refused to write, often because the files are too large.`,
  `Remove a file, or shorten its text under View text.`));

const P = [];

P.push(start('Saved info and files', ['saved'], `
  <p class="r">A text box about you, and up to 5 files (PDF, Word, text). Kept in Edge's storage and sent with every request.</p>
  <p class="r soft">src/settings.js, src/files.js, server/files.py</p>`));

P.push(`<h1>The text box</h1>
${chain(
  step('you type ' + right + ' <b>onProfileInput()</b>', 'settings.js:87'),
  step('state.settings.profile is updated at once: the next request uses it', 'settings.js:88'),
  step('"Saving..."; saved 400 ms after the last key', 'settings.js:89-91'),
  step('saveProfile: chrome.storage.local.set ' + right + ' "Saved. Used in every chat and email."', 'settings.js:94-99')
)}
<p class="r soft" style="margin-top:10px">Delete: a second click to confirm, then empty.</p>`);

P.push(`<h1>Adding a file</h1>
${chain(
  step('+ Add file clicks a hidden <span class="m">&lt;input type="file"&gt;</span>; you pick files', 'sidepanel.js:64-68'),
  step('<b>addFiles()</b>: room left? (5 at most)', 'files.js:14-18'),
  step('each file: <span class="m">POST /files/read</span> as form data', 'postFile, server.js:55'),
  step('server: .pdf ' + right + ' pypdf; .docx ' + right + ' python-docx; .txt .md ' + right + ' plain text', 'read_file_text, files.py:46'),
  step('only the <b>text</b> comes back, and only the text is kept', '')
)}`);

P.push(`<h1>The kind of a file</h1>
<p class="r">A guess from the file name (files.js:26-31):</p>
<div class="rows" style="margin-top:8px;gap:4px">
  ${kv('CV', 'cv, resume, lebenslauf')}
  ${kv('cover letter', 'letter, anschreiben, motivation')}
  ${kv('instructions', 'instruction, guide, rules, style, ...')}
  ${kv('none of these', 'the first file is a CV, later ones letters')}
</div>
<p class="r" style="margin-top:10px">A fixed word list. You can change the kind in the list.</p>
<p class="r" style="margin-top:6px">Then <span class="m">state.files.push({ name, kind, text })</span> and <span class="m">chrome.storage.local.set({ files })</span>.</p>`);

P.push(`<h1>How each kind is used</h1>
<div class="rows" style="gap:10px">
  ${kv('CV', 'every request, in <span class="m">&lt;cv&gt;</span>: facts about you')}
  ${kv('cover letter', 'only when an email is written or humanized, in <span class="m">&lt;user_writing&gt;</span>: your style. Their names and companies must not be reused.')}
  ${kv('instructions', 'every request, followed like saved info')}
</div>
<p class="r" style="margin-top:10px">When they disagree: the chat, then saved info, then instruction files. <span class="soft m">system_text, prompts.py</span></p>`);

P.push(`<h1>The file list</h1>
<div class="rows" style="gap:8px">
  ${kv('kind', 'a dropdown; a change is saved at once')}
  ${kv('~tokens', 'text length ÷ 4')}
  ${kv('View text', 'shows the text. You can correct a badly read file; saved 400 ms after the last key')}
  ${kv('Remove', 'a second click to confirm')}
</div>
<p class="r" style="margin-top:10px">Files over 40% of the window: "These files take about ...% of the assistant's memory before the chat starts." <span class="soft m">files.js:55</span></p>`);

P.push(prob(`"No text found in cv.pdf. It may be a scanned image; add a Word or text version instead."`,
  `The PDF holds pictures of text, not text. Under 20 characters were found.`,
  `Add a Word or text version.`));

P.push(prob(`"cv.pages: only PDF, Word (.docx) and text (.txt) files can be read. Save it as one of these first."`,
  `The file type is not one the server reads.`,
  `Save or export it as PDF or .docx.`));

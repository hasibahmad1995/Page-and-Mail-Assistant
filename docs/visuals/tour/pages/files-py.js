const P = [];

P.push(`<h1>server/files.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>1: FileError</span></div>
  <div class="kv r"><b>Functions:</b><span>4: pdf_text, docx_text, read_file_text, file_error</span></div>
  <div class="kv r"><b>Variables:</b><span>2 patterns</span></div>
  <div class="kv r"><b>Imports:</b><span>pypdf, python-docx, and from jscompat</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it turns an uploaded PDF, Word or text file into plain text.</p>`);

P.push(`<h1>read_file_text(): by file type</h1>
<div class="rows">
  <div class="kv r"><b>.pdf</b><span><span class="m">pdf_text</span>: pypdf reads the text of each page. Password-protected: tries an empty password, else "file_password".</span></div>
  <div class="kv r"><b>.docx</b><span><span class="m">docx_text</span>: python-docx reads every paragraph, tables included.</span></div>
  <div class="kv r"><b>.txt .md</b><span>read as UTF-8 text</span></div>
  <div class="kv r"><b>other</b><span>"file_type"</span></div>
</div>
<p class="r" style="margin-top:12px">Then: line endings made the same, spaces before line breaks removed. Fewer than 20 non-space characters: "file_empty".</p>`);

P.push(`<h1>FileError and its messages</h1>
<p class="r">FileError carries a code. main.py turns it into status 422 and <span class="m">file_error</span>'s sentence:</p>
<div class="rows" style="margin-top:10px;gap:6px">
  <div class="kv r"><b>file_type</b><span>"only PDF, Word (.docx) and text (.txt) files can be read ..."</span></div>
  <div class="kv r"><b>file_password</b><span>"... is password-protected. Save a copy without a password ..."</span></div>
  <div class="kv r"><b>file_empty</b><span>"No text found in ... It may be a scanned image ..."</span></div>
  <div class="kv r"><b>file_broken</b><span>"... couldn't be read. Try saving it again as PDF or .docx."</span></div>
</div>`);

P.push(prob(`A .doc file (old Word) is refused.`,
  `Only .docx is supported.`,
  `Open it in Word and save as .docx.`));

P.push(prob(`"No text found" for a PDF that shows text.`,
  `The PDF holds pictures of text (a scan). pypdf reads only real text.`,
  `Add a Word or text version.`));

const P = [];

P.push(`<h1>Call chain: adding a file</h1>
${say("What happens when you add a CV or a letter: the server reads its text, and the panel saves that text.")}
<div class="box rows">
  ${kv('Starts', 'you press + Add file in Saved info and pick cv.pdf')}
  ${kv('Ends', 'the file\'s text is in the list and in Edge\'s storage')}
</div>
${tree(`listener: $("addFileBtn") "click"     sidepanel.js:64
└─ $("fileInput").click(): the file window opens
listener: $("fileInput") "change"     sidepanel.js:65
└─ addFiles(files)                    files.js:14
    ├─ postFile(file)                 server.js:55
    │   └─ send("/files/read", ...)
    │        ─▶ read_file(file)       main.py:99
    │           └─ read_file_text(name, type, data)  files.py:46
    │               └─ pdf_text(data)                 files.py:18
    └─ saveFiles(message)             files.js:42
        ├─ renderFiles(), renderChecks()
        └─ chrome.storage.local.set({ files })`)}`);

P.push(`<h1>1. Two listeners</h1>
${say("The visible “+ Add file” button opens a hidden file picker. When you pick a file, the panel starts reading it.")}
${fn('$("addFileBtn").addEventListener("click", () => $("fileInput").click())', 'sidepanel.js:64', `
  ${kv('why', 'the real file picker, <span class="m">&lt;input type="file" hidden&gt;</span>, is hidden. The visible button clicks it.')}`)}
${fn('$("fileInput").addEventListener("change", async () => { ... })', 'sidepanel.js:65-68', `
  ${kv('async', 'yes: an arrow function marked async')}
  ${kv('does', '<span class="m">await addFiles($("fileInput").files)</span>, then empties the picker so the same file can be picked again')}`)}
${pass('calls with: the picked files (a FileList)')}
${nx('addFiles(list)')}`);

P.push(`<h1>2. addFiles(list)</h1>
${say("For each file, the panel asks the server for its text and guesses from the name whether it is a CV, a letter or instructions.")}
${fn('async function addFiles(list)', 'files.js:14', `
  ${kv('async', 'yes')}
  ${kv('parameter', '<span class="m">list</span> = [cv.pdf]')}
  ${kv('variables', '<span class="m">picked</span> = an array of the files; <span class="m">room</span> = 5 − files saved; <span class="m">errors</span> = []<br>per file: <span class="m">text</span>; <span class="m">looksCv</span> = true ("cv" in the name); <span class="m">looksLetter</span>, <span class="m">looksRules</span> = false; <span class="m">hasCv</span>; <span class="m">kind</span> = "cv"')}
  ${kv('awaits', '<span class="m">postFile(file)</span> → { text }; at the end <span class="m">saveFiles(errors.join(" "))</span>')}
  ${kv('returns', 'nothing')}`)}`);

P.push(`<h1>3. postFile(file)</h1>
${say("The file is sent to the server the way a web form uploads a file.")}
${fn('function postFile(file)', 'server.js:55', `
  ${kv('async', 'no; it returns send()\'s Promise')}
  ${kv('parameter', '<span class="m">file</span> = cv.pdf')}
  ${kv('variables', '<span class="m">form</span> = new FormData(); <span class="m">form.append("file", file, file.name)</span>')}
  ${kv('returns', '<span class="m">send("/files/read", { method: "POST", body: form })</span>')}`)}
<p class="r" style="margin-top:10px">FormData sends the file's bytes as "multipart/form-data", the format a web form uses for uploads. Not JSON.</p>`);

P.push(`<h1>4. read_file(file)</h1>
${say("The server reads the PDF or Word file and returns only its text.")}
${fn('async def read_file(file: UploadFile = File(...))', 'main.py:99', `
  ${kv('async', 'yes')}
  ${kv('parameter', '<span class="m">file</span> = the uploaded file: filename "cv.pdf", content_type "application/pdf"')}
  ${kv('awaits', '<span class="m">file.read()</span> → the bytes')}
  ${kv('returns', '<span class="m">FileText(text=read_file_text(...))</span> → JSON <span class="m">{"text": "Hasib Ahmad ..."}</span><br>FileError → status 422 with the plain message')}`)}
${fn('def read_file_text(name, content_type, data)', 'files.py:46', `
  ${kv('async', 'no')}
  ${kv('variables', '<span class="m">lower</span> = "cv.pdf"; <span class="m">text</span>')}
  ${kv('calls', '.pdf → pdf_text(data): pypdf, the text of every page')}
  ${kv('returns', 'the text, tidied; under 20 letters → FileError("file_empty")')}`)}`);

P.push(`<h1>5. Back in addFiles(), saveFiles()</h1>
${say("The panel adds the file to the list and saves its text in Edge's storage.")}
<div class="chain">
  <div class="r">send() returns <span class="m">{ text: "..." }</span>; addFiles takes it with <span class="m">const { text } = await postFile(file)</span></div>
  ${pass('')}
  <div class="r"><span class="m">state.files.push({ name: "cv.pdf", kind: "cv", text })</span> <span class="m soft">files.js:32</span></div>
</div>
${fn('async function saveFiles(message)', 'files.js:42', `
  ${kv('async', 'yes')}
  ${kv('parameter', '<span class="m">message</span> = "" (no errors)')}
  ${kv('calls', 'renderFiles(): the list; renderChecks(): the checks again')}
  ${kv('awaits', '<span class="m">chrome.storage.local.set({ files: state.files })</span>: only names, kinds and text are kept')}
  ${kv('returns', 'nothing')}`)}`);

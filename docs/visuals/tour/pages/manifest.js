const P = [];

P.push(`<h1>manifest.json contains</h1>
<div class="box rows">
  <div class="kv r"><b>Kind:</b><span>a settings file, not code. Nothing in it runs.</span></div>
  <div class="kv r"><b>Read by:</b><span>Edge, when the extension is loaded</span></div>
  <div class="kv r"><b>Entries:</b><span>9 names with values</span></div>
  <div class="kv r"><b>Functions, classes, imports:</b><span>none</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it tells Edge what this extension is, what it is allowed to do, and which files to start.</p>
<p class="r soft" style="margin-top:12px">The file is written in <b>JSON</b>: a text format of names and values, like <span class="m">"name": "Page and Mail Assistant"</span>.</p>`);

P.push(`<h1>Who the extension is</h1>
<div class="rows">
  <div class="kv r"><b>manifest_version</b><span><span class="m">3</span>: which set of extension rules it follows. Version 3 is the current one, called Manifest V3 (MV3).</span></div>
  <div class="kv r"><b>name</b><span>"Page and Mail Assistant", shown on the extensions page</span></div>
  <div class="kv r"><b>version</b><span>"1.0.0"</span></div>
  <div class="kv r"><b>description</b><span>the one-sentence text under the name</span></div>
</div>`);

P.push(`<h1>What it is allowed to do</h1>
<p class="r">Edge blocks every browser feature that is not listed here. A call to an unlisted feature fails.</p>
<div class="rows" style="margin-top:14px">
  <div class="kv r"><b>sidePanel</b><span>may open a side panel</span></div>
  <div class="kv r"><b>scripting</b><span>may run a function inside a web page. Used to read the page's text (page.js).</span></div>
  <div class="kv r"><b>storage</b><span>may save data inside Edge: settings, saved info, files</span></div>
  <div class="kv r"><b>host_permissions</b><span><span class="m">http://*/*</span> and <span class="m">https://*/*</span>: the pages where "scripting" may run. <span class="m">*</span> means "any", so: every normal web page.</span></div>
</div>`);

P.push(`<h1>Which files Edge starts</h1>
<div class="chain">
  <div class="r"><b>background</b> ${right} <span class="m">background.js</span></div>
  <div class="r soft" style="padding-left:1.2em">a small script Edge runs in the background, outside any page</div>
  <div class="arrow draw r">${down(36)}</div>
  <div class="r"><b>action</b> ${right} the extension's icon in the toolbar</div>
  <div class="r soft" style="padding-left:1.2em"><span class="m">default_title</span> is the text shown when you hover over it</div>
  <div class="arrow draw r">${down(36)}</div>
  <div class="r"><b>side_panel</b> ${right} <span class="m">sidepanel.html</span></div>
  <div class="r soft" style="padding-left:1.2em">the page shown inside the side panel</div>
</div>`);

P.push(prob(`Edge refuses to load the extension and names the manifest.`,
  `The file is missing, has the wrong name, or the JSON is broken (a missing comma or quote).`,
  `The file name must be exactly <span class="m">manifest.json</span>. On day 1 of this project it was misspelled <span class="m">mainfest.json</span> (project log, chapter 2).`));

P.push(prob(`The panel says the tab can't be read, on a normal web page.`,
  `"scripting" or "host_permissions" is missing, so Edge blocks reading the page.`,
  `The permissions lines. On Edge's own pages (edge://...), the add-on store and PDFs, reading is always blocked, whatever the manifest says.`));

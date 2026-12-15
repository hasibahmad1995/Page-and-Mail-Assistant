const P = [];

P.push(`<h1>Opening the panel</h1>
<div class="box rows">
  ${kv('You do', 'click the extension\'s icon in Edge\'s toolbar')}
  ${kv('You get', 'the panel at the side of the window')}
  ${kv('Files', 'manifest.json, background.js, sidepanel.html, src/sidepanel.js')}
</div>
<p class="r" style="margin-top:18px">For the chat and the email parts, the Python server must also run (start-server.bat).</p>`);

P.push(`<h1>Where the panel comes from</h1>
${chain(
  step('Edge reads <b>manifest.json</b> when the extension is loaded', ''),
  step('<span class="m">"side_panel": { "default_path": "sidepanel.html" }</span><br>= the panel shows the page sidepanel.html', ''),
  step('<span class="m">"background": { "service_worker": "background.js" }</span><br>= Edge runs background.js', ''),
  step('background.js: <span class="m">setPanelBehavior({ openPanelOnActionClick: true })</span><br>= a click on the icon opens the panel', 'background.js:1-3'),
  step('you click the icon ' + right + ' Edge opens the panel and loads sidepanel.html', '')
)}`);

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>action</b><span class="what">the extension's icon in the toolbar. "action" in manifest.json.</span></div>
  <div class="def r"><b>service worker</b><span class="what">a script Edge runs for an extension in the background, without a page of its own. Here it has one job: line 2.</span></div>
  <div class="def r"><b>side panel</b><span class="what">Edge's area at the side of the window, where an extension shows its own page. It stays open while you switch tabs.</span></div>
</div>`);

P.push(`<h1>sidepanel.html loads</h1>
${chain(
  step('Edge reads sidepanel.html from top to bottom', ''),
  step('the CSS: how everything looks', 'lines 6-144'),
  step('the parts: header, draft box, chat, input, buttons', 'lines 146-353'),
  step('the last line: <span class="m">&lt;script type="module" src="src/sidepanel.js"&gt;</span>', 'line 354'),
  step('sidepanel.js loads, and through its imports the other 11 files in src/', ''),
  step('at the end of sidepanel.js, <span class="m">init()</span> runs once', 'src/sidepanel.js:79')
)}`);

P.push(`<h1>init(): the first things it does</h1>
${chain(
  step('1. <b>bind()</b> connects every button to its function (37 listeners)', 'src/sidepanel.js:17'),
  step('2. an empty chat with 3 suggestion buttons; the chat view', 'renderChat, showView("chat")'),
  step('3. <b>loadSettings()</b>: settings, saved info and files from Edge\'s storage', 'src/settings.js:12'),
  step('4. first start ever ' + right + ' Help. No Base URL or Model ID ' + right + ' Settings', 'src/sidepanel.js:85-92'),
  step('5. <b>loadPage()</b>: reads the tab in front', 'src/page.js:55'),
  step('6. <b>serverRunning()</b>: asks the server <span class="m">GET /health</span>. No answer ' + right + ' a notice', 'src/server.js:61')
)}`);

P.push(`<h1>The server is a separate program</h1>
<p class="r">The panel's code runs inside Edge. The AI logic runs in the Python server: a separate program on your computer, started by start-server.bat.</p>
<p class="r" style="margin-top:12px">The panel reaches it at <span class="m">http://127.0.0.1:8765</span> (SERVER_URL in src/config.js).</p>
<p class="r" style="margin-top:12px"><b>Without the server</b> the panel still opens and reads the page. The chat, Draft email, Humanize, the checks under the draft and adding files do not work.</p>`);

P.push(prob(`On opening: "The assistant's local server isn't running. Double-click start-server.bat in the extension's folder, then try again."`,
  `Step 6 asked <span class="m">/health</span> and nothing answered at 127.0.0.1:8765.`,
  `Double-click start-server.bat and keep its window open.`));

P.push(prob(`You click the icon. No panel opens.`,
  `The extension is off or failed to load, so background.js did not run.`,
  `<span class="m">edge://extensions</span>: is it switched on? Does it show "Errors"?`));

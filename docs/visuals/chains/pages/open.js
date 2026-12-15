const P = [];

P.push(`<h1>Call chain: opening the panel</h1>
${say("What happens once, right when the panel opens: buttons are connected, saved settings are loaded, the page is read, and the server is checked.")}
<div class="box rows">
  ${kv('Starts', 'sidepanel.html loads src/sidepanel.js')}
  ${kv('Ends', 'the panel shows this tab\'s page, and says if the server is missing')}
</div>
${tree(`init()                         sidepanel.js:79
├─ bind()                      sidepanel.js:17
├─ renderChat()                chat.js:184
├─ showView("chat")            ui.js:72
├─ loadSettings()              settings.js:12
├─ chrome.storage.local.get({ seenHelp: false })
├─ showView("help" or "settings")
├─ loadPage()                  page.js:55  (see "Reading the page")
└─ serverRunning()             server.js:61
    └─ notRunningNotice(), setNotice(kind, text)`)}`);

P.push(`<h1>1. init()</h1>
${say("The starting function. It runs once, by itself, when the panel's code loads.")}
${fn('(async function init() { ... })();', 'sidepanel.js:79', `
  ${kv('async', 'yes')}
  ${kv('what', 'a function written inside ( ) and called at once with (). It runs one time, when the file loads.')}
  ${kv('parameters', 'none')}
  ${kv('variables', '<span class="m">seenHelp</span> = has Help been shown before?')}
  ${kv('returns', 'nothing')}`)}
${pass('first call')}
${nx('bind()')}`);

P.push(`<h1>2. bind(), renderChat(), showView()</h1>
${say("These connect every button to its job, draw the empty chat, and show the chat screen.")}
${fn('function bind()', 'sidepanel.js:17', `
  ${kv('async', 'no')}
  ${kv('does', 'sets 37 listeners: buttons, keys, typing, and 2 for Edge\'s tabs')}
  ${kv('returns', 'nothing')}`)}
${fn('function renderChat()', 'chat.js:184', `
  ${kv('variables', '<span class="m">c</span> = state.convo, still null; <span class="m">msgs</span> = []')}
  ${kv('does', 'no messages → showEmpty(c): "Ask about this job" and 3 suggestions')}`)}
${fn('function showView(name)', 'ui.js:72', `
  ${kv('parameter', '<span class="m">name</span> = "chat"')}
  ${kv('does', '<span class="m">document.body.dataset.view = "chat"</span>; the CSS shows the chat')}`)}`);

P.push(`<h1>3. loadSettings()</h1>
${say("This loads what Edge saved for this extension: your settings, your saved info and your files.")}
${fn('async function loadSettings()', 'settings.js:12', `
  ${kv('async', 'yes')}
  ${kv('variables', '<span class="m">s</span> = the saved settings<br><span class="m">files</span> = the saved files')}
  ${kv('awaits', '<span class="m">chrome.storage.local.get(DEFAULTS)</span> → s<br>DEFAULTS gives a value for every name not saved yet<br><span class="m">chrome.storage.local.get({ files: [] })</span> → { files }')}
  ${kv('changes', '<span class="m">state.settings = { ...DEFAULTS, ...s }</span>, the Settings boxes, <span class="m">state.files</span>')}
  ${kv('returns', 'nothing')}`)}
${pass('back in init(), the first-start check')}
${nx('chrome.storage.local.get({ seenHelp: false })')}`);

P.push(`<h1>4. Help or Settings?</h1>
${say("The very first time, Help opens. After that, Settings opens until the AI is set up.")}
<div class="chain">
  <div class="r"><span class="m">({ seenHelp } = await chrome.storage.local.get({ seenHelp: false }))</span><br><span class="soft">the ( ) let a line start with { and take seenHelp out of the object</span></div>
  ${pass('false: the first start ever')}
  <div class="r">showView("help"); then <span class="m">chrome.storage.local.set({ seenHelp: true })</span></div>
  ${pass('true, but Base URL or Model ID empty')}
  <div class="r">showView("settings")</div>
</div>
<p class="r soft" style="margin-top:10px">sidepanel.js:85-92</p>`);

P.push(`<h1>5. loadPage(), then serverRunning()</h1>
${say("After reading the page, the panel knocks on the server's door once. A running server answers “ok”.")}
<p class="r"><span class="m">await loadPage()</span>: the whole chain is in "Reading the page".</p>
${fn('async function serverRunning()', 'server.js:61', `
  ${kv('async', 'yes')}
  ${kv('parameters', 'none')}
  ${kv('awaits', '<span class="m">fetch("http://127.0.0.1:8765/health")</span>')}
  ${kv('returns', '<span class="m">res.ok</span>: true when the server answered 200. Nothing answers → fetch throws → the catch returns <span class="m">false</span>')}`)}
${fn('async def health()', 'main.py:51', `
  ${kv('returns', '<span class="m">{"ok": True}</span>')}`)}`);

P.push(`<h1>6. When it returns false</h1>
${say("If nobody answered, the panel shows a message telling you to start the server.")}
${fn('function notRunningNotice()', 'server.js:70', `
  ${kv('returns', '<span class="m">{ kind: "server", text: "The assistant\'s local server isn\'t running. ..." }</span>')}`)}
${pass('init: <span class="m">const n = notRunningNotice()</span>')}
${fn('function setNotice(kind, text)', 'ui.js:6', `
  ${kv('parameters', '<span class="m">kind</span> = "server"; <span class="m">text</span> = the message')}
  ${kv('changes', 'noticeKind = "server"; the notice text; the notice is shown')}
  ${kv('returns', 'nothing')}`)}
<p class="r" style="margin-top:10px">init() ends. From now on, the listeners set by bind() start every other chain.</p>`);

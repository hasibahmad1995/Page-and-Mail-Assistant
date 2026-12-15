"""Builds "How it works": one short tour per feature, from what you click to what happens in the code.
Uses the code tour's builder (../tour/build.py) with its own list, helpers and index.

Usage: python build.py            (everything)
       python build.py emails ask (only these)
Each pages/<name>.js defines a list P of page HTML strings.
"""
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tour"))
import build as T  # noqa: E402

T.HERE = HERE
T.TOUR = "How it works"
T.INDEX_LINK = "all features"
T.GROUPS = ("Start", "The page", "The chat", "The email draft", "Memory", "Setup")

# (name, title, group), in the order you meet them
T.FILES = [
    ("open", "Opening the panel", "Start"), ("parts", "The panel's parts", "Start"),
    ("read", "Reading the page", "The page"), ("emails", "Finding email addresses", "The page"),
    ("session", "One chat per page", "The page"), ("ai-gets", "What the AI receives", "The page"),
    ("ask", "Asking a question", "The chat"), ("chat-email", "Asking for an email in the chat", "The chat"),
    ("draft-btn", "The Draft email button", "The email draft"), ("checks", "Checks under the draft", "The email draft"),
    ("humanize", "Humanize", "The email draft"), ("undo", "Undo and Clear draft", "The email draft"),
    ("sending", "Gmail, mail app, Copy", "The email draft"),
    ("forget", "Clear chat, Forget, Clear memory", "Memory"), ("meter", "The memory bar", "Memory"),
    ("settings", "Settings", "Setup"), ("saved", "Saved info and files", "Setup"), ("errors", "When something fails", "Setup"),
]

T.EXTRA_CSS = r"""
.sk{border:2px solid var(--ink);border-radius:255px 14px 225px 14px/14px 225px 14px 255px;padding:9px 11px;display:flex;flex-direction:column;gap:5px;font-size:.6em;line-height:1.25;max-width:340px}
.sk-row{display:flex;gap:5px;align-items:center;flex-wrap:wrap}
.sk-el{border:1.5px solid var(--soft);color:var(--soft);border-radius:6px;padding:2px 6px;display:inline-flex;align-items:center;gap:4px}
.sk-el.hot{border:2.5px solid var(--ink);color:var(--ink);background:var(--mark);font-weight:700}
.sk-grow{flex:1}
.sk-tall{min-height:3.4em;align-items:flex-start}
.sk-box{border:1.5px dashed var(--soft);border-radius:8px;padding:5px;display:flex;flex-direction:column;gap:4px}
.sk-box.hot{border:2.5px solid var(--ink)}
.sk-cap{color:var(--soft)}
.sk svg{width:12px;height:12px}
.sk svg *{fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none}
"""

T.EXTRA_JS = r"""
const IC = {
  reload: '<svg viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>',
  saved: '<svg viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  send: '<svg viewBox="0 0 24 24"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>'
};
// a drawing of the panel; the parts named in "on" are marked
const sketch = (on = []) => {
  const h = (k) => on.includes(k) ? ' hot' : '';
  const e = (k, html, cls = '') => `<span class="sk-el ${cls}${h(k)}">${html}</span>`;
  return `<div class="sk r">
  <div class="sk-row">${e('title', 'page title<br>12,345 characters read', 'sk-grow')}${e('reload', IC.reload)}${e('saved', IC.saved)}${e('settings', IC.settings)}${e('help', IC.help)}</div>
  ${e('emails', 'Emails found: anna@uni.fi')}
  <div class="sk-box${h('draft')}"><span class="sk-cap">▾ Email draft</span>
    ${e('to', 'To')}${on.includes('topick') ? e('topick', 'Found on the page: anna@uni.fi') : ''}${e('subject', 'Subject')}${e('body', 'Body', 'sk-tall')}${on.includes('checks') ? e('checks', '2 phrases often sound machine-written: …') : ''}${on.includes('undo') ? e('undo', 'Humanized. … [Undo]') : ''}
    <div class="sk-row">${e('humanize', 'Humanize')}${e('gmail', 'Open in Gmail')}${e('mailapp', 'Open in mail app')}${e('copy', 'Copy')}${e('cleardraft', 'Clear draft')}</div>
  </div>
  ${e('chat', 'chat: your messages and the answers', 'sk-tall')}
  ${on.includes('notice') ? e('notice', 'notice: what went wrong, in plain words  ×') : ''}
  <div class="sk-row">${e('input', 'Ask about this page...', 'sk-grow')}${e('send', IC.send)}</div>
  <div class="sk-row">${e('draftbtn', 'Draft email')}${e('clearchat', 'Clear chat')}${e('clearmem', 'Clear memory')}</div>
  ${e('meter', 'Memory 42% used')}
</div>`;
};
const kv = (k, v) => `<div class="kv r"><b>${k}</b><span>${v}</span></div>`;
const step = (what, where) => `<div class="r">${what}${where ? `<br><span class="m soft">${where}</span>` : ''}</div>`;
const chain = (...s) => '<div class="chain">' + s.join(`<div class="arrow draw r">${down(26)}</div>`) + '</div>';
const start = (title, on, rows) => `<h1>${title}</h1>${sketch(on)}<div class="rows" style="margin-top:14px">${rows}</div>`;
"""

T.INDEX = r"""<title>How It Works</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&family=IBM+Plex+Mono:wght@400&display=swap">
<style>
:root{--bg:#fbfaf6;--ink:#1d1f22;--soft:#6b6f76;--hand:"Kalam","Segoe Print","Comic Sans MS",cursive;--mono:"IBM Plex Mono",ui-monospace,Consolas,monospace}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#050505;--ink:#f1f1ee;--soft:#9c9fa5;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#050505;--ink:#f1f1ee;--soft:#9c9fa5;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:400 20px/1.45 var(--hand);padding:22px max(16px,env(safe-area-inset-left,0px)) 30px}
.sheet{max-width:640px;margin:0 auto}
h1{font-weight:700;font-size:1.7em;margin:0 0 6px;display:inline-block;padding-bottom:4px;background:linear-gradient(var(--ink),var(--ink)) left bottom/100% 2px no-repeat}
h2{font-weight:700;font-size:1.15em;margin:26px 0 8px}
p{margin:0}
.soft{color:var(--soft)}
ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
li{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
li a.f{color:var(--ink)}
li .n{color:var(--soft);font-size:.8em}
li a.pdf{font-size:.8em;color:var(--soft)}
a:focus-visible{outline:2px dashed var(--ink);outline-offset:3px}
.all{display:inline-block;margin-top:14px;font:inherit;color:var(--ink);border:2px solid var(--ink);border-radius:255px 12px 225px 12px/12px 225px 12px 255px;padding:2px 16px;text-decoration:none}
</style>
<div class="sheet">
<h1>How it works</h1>
<p>Every feature of Page and Mail Assistant, from what you click to what the code does, with the file and line for each step.</p>
<p class="soft" style="margin-top:8px">In the order you meet them. Each feature has a web version and a printable A5 PDF.</p>
<a class="all" href="pdf/all.pdf">all features in one PDF (__TOTAL__ pages)</a>
__GROUPS__
</div>
"""

if __name__ == "__main__":
    T.main()

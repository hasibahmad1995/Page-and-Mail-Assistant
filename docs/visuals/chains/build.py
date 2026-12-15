"""Builds "Call chains": each action followed call by call, from the first function to the AI and back.
For every function: where it is, async or not, its parameters (with example values), its variables, what it returns,
and where that value goes next. Uses the code tour's builder (../tour/build.py).

Usage: python build.py            (everything)
       python build.py send       (only these)
"""
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tour"))
import build as T  # noqa: E402

T.HERE = HERE
T.TOUR = "Call chains"
T.INDEX_LINK = "all chains"
T.GROUPS = ("The main chain", "Other chains")

T.FILES = [
    ("send", "Send a chat message", "The main chain"),
    ("open", "Opening the panel", "Other chains"), ("read", "Reading the page", "Other chains"),
    ("draft", "Draft email", "Other chains"), ("humanize", "Humanize", "Other chains"),
    ("checks", "Checks under the draft", "Other chains"), ("file", "Adding a file", "Other chains"),
]

T.EXTRA_CSS = r"""
.fn-h{display:flex;justify-content:space-between;align-items:baseline;gap:4px 10px;flex-wrap:wrap;margin-bottom:8px}
.fn-n{font-size:.86em;font-weight:700}
.box .kv{grid-template-columns:5.6em minmax(0,1fr)}
.arrow .lbl{font-size:.88em}
.tree{font-family:var(--mono);font-size:.68em;white-space:pre;line-height:1.55;overflow-wrap:normal}
.nx{font-family:var(--mono);font-size:.8em;font-weight:700}
.plain{border-left:3px solid var(--ink);padding:1px 0 1px 10px;margin:-6px 0 14px}
"""

T.EXTRA_JS = r"""
const kv = (k, v) => `<div class="kv r"><b>${k}</b><span>${v}</span></div>`;
// one function: its name and parameters, where it is, and rows (async, parameters, variables, returns ...)
const fn = (sig, where, rows) => `<div class="box r"><div class="fn-h"><span class="m fn-n">${sig}</span><span class="m soft">${where}</span></div><div class="rows" style="gap:6px">${rows}</div></div>`;
const pass = (lbl) => `<div class="arrow draw r">${down(30)}<span class="lbl">${lbl}</span></div>`;
const nx = (sig) => `<p class="r nx">${sig}</p>`;
const tree = (t) => `<div class="tree r">${t}</div>`;
// the plain-language line under each heading: what this page is about, without code words
const say = (t) => `<p class="r plain">${t}</p>`;
"""

T.INDEX = r"""<title>Call Chains</title>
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
<h1>Call chains</h1>
<p>Each action followed function by function, from the first call to the AI and back. For every function: async or not, its parameters with example values, its variables, what it returns, and where that value goes next.</p>
<p class="soft" style="margin-top:8px">Start with "Send a chat message": it passes through most of the project. Each chain has a web version and a printable A5 PDF.</p>
<a class="all" href="pdf/all.pdf">all chains in one PDF (__TOTAL__ pages)</a>
__GROUPS__
</div>
"""

if __name__ == "__main__":
    T.main()

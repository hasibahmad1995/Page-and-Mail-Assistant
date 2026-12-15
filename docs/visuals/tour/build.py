"""Builds the code tour from pages/<name>.js: a web page per file (html/), a printable A5 PDF per file (pdf/),
one PDF with every file (pdf/all.pdf), and the index page (index.html).

Usage: python build.py            (everything)
       python build.py send main  (only these files)
Each pages/<name>.js defines a list P of page HTML strings. The helpers down(), up(), right and prob() are shared.
"""
import pathlib
import subprocess
import sys
import tempfile

from pypdf import PdfWriter

HERE = pathlib.Path(__file__).resolve().parent
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

# another set of pages (docs/visuals/features) reuses this file and changes these
TOUR = "Code tour"
INDEX_LINK = "all files"
GROUPS = ("Extension", "Panel", "Server")
EXTRA_CSS = ""
EXTRA_JS = ""

# order: the way a click on Send travels; (name, file label, group)
FILES = [
    ("manifest", "manifest.json", "Extension"), ("background", "background.js", "Extension"),
    ("sidepanel-html", "sidepanel.html", "Extension"), ("start-server", "start-server.bat", "Extension"),
    ("sidepanel", "src/sidepanel.js", "Panel"), ("state", "src/state.js", "Panel"), ("config-js", "src/config.js", "Panel"),
    ("page", "src/page.js", "Panel"), ("send", "src/send.js", "Panel"), ("server-js", "src/server.js", "Panel"),
    ("chat", "src/chat.js", "Panel"), ("draft", "src/draft.js", "Panel"), ("memory", "src/memory.js", "Panel"),
    ("settings", "src/settings.js", "Panel"), ("files-js", "src/files.js", "Panel"), ("ui", "src/ui.js", "Panel"),
    ("main", "server/main.py", "Server"), ("models", "server/models.py", "Server"), ("graph", "server/graph.py", "Server"),
    ("routing", "server/routing.py", "Server"), ("prompts", "server/prompts.py", "Server"), ("llm", "server/llm.py", "Server"),
    ("email_parse", "server/email_parse.py", "Server"), ("humanize", "server/humanize.py", "Server"),
    ("factcheck", "server/factcheck.py", "Server"), ("checks", "server/checks.py", "Server"), ("files-py", "server/files.py", "Server"),
    ("ollama", "server/ollama.py", "Server"), ("config-py", "server/config.py", "Server"), ("jscompat", "server/jscompat.py", "Server"),
    ("tests", "server/tests/", "Server"),
]

HELPERS = r"""
const down = (h = 52) => `<svg width="22" height="${h}" viewBox="0 0 22 ${h}" aria-hidden="true"><path style="--len:${h + 30}" d="M11 2 C 9 ${h * .35}, 13 ${h * .6}, 11 ${h - 3} M3 ${h - 12} L11 ${h - 2} L19 ${h - 12}"/></svg>`;
const up = (h = 52) => `<svg width="22" height="${h}" viewBox="0 0 22 ${h}" aria-hidden="true"><path style="--len:${h + 30}" d="M11 ${h - 2} C 13 ${h * .6}, 9 ${h * .35}, 11 3 M3 13 L11 3 L19 13"/></svg>`;
const right = `<svg width="34" height="16" viewBox="0 0 34 16" aria-hidden="true"><path style="--len:60" d="M2 8 C 12 6, 20 10, 31 8 M24 2 L32 8 L24 14"/></svg>`;
const prob = (see, what, look) => `<h1>If it goes wrong</h1>
<div class="box rows">
  <div class="kv r"><b>You see</b><span>${see}</span></div>
  <div class="kv r"><b>What happened</b><span>${what}</span></div>
  <div class="kv r"><b>Look at</b><span>${look}</span></div>
</div>`;
"""

FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&family=IBM+Plex+Mono:wght@400&display=swap">'

# ---------- the web page for one file (notepad style, back/next) ----------
SCREEN_CSS = r"""
:root{--bg:#fbfaf6;--ink:#1d1f22;--soft:#6b6f76;--mark:#ffe98a;--hand:"Kalam","Segoe Print","Comic Sans MS",cursive;--mono:"IBM Plex Mono",ui-monospace,Consolas,monospace}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#050505;--ink:#f1f1ee;--soft:#9c9fa5;--mark:#5a4d12;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#050505;--ink:#f1f1ee;--soft:#9c9fa5;--mark:#5a4d12;color-scheme:dark}
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:400 21px/1.45 var(--hand);padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.sheet{max-width:620px;margin:0 auto;min-height:100%;display:flex;flex-direction:column;padding:22px 0 18px}
.page{flex:1}
h1{font-weight:700;font-size:1.65em;line-height:1.2;margin:0 0 22px;display:inline-block;padding-bottom:4px;background:linear-gradient(var(--ink),var(--ink)) left bottom/100% 2px no-repeat}
p{margin:0}
.m{font-family:var(--mono);font-size:.72em}
.soft{color:var(--soft)}
.hl{background:var(--mark);border-radius:4px;padding:0 4px}
.box{border:2.5px solid var(--ink);border-radius:255px 14px 225px 14px/14px 225px 14px 255px;padding:14px 20px}
.rows{display:flex;flex-direction:column;gap:12px}
.kv{display:grid;grid-template-columns:7.2em minmax(0,1fr);gap:8px}
.kv b{font-weight:700;overflow-wrap:anywhere}
.r{opacity:0;transform:translateY(5px);transition:opacity .5s,transform .5s}
.r.on{opacity:1;transform:none}
.chain{display:flex;flex-direction:column;align-items:flex-start}
.arrow{display:flex;align-items:center;gap:10px;margin:2px 0 2px 26px;min-height:44px}
.arrow svg{flex:0 0 auto;overflow:visible}
svg path{fill:none;stroke:var(--ink);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.fork svg,.what svg,.r>svg{vertical-align:middle;margin:0 4px}
.arrow .lbl{font-size:.9em}
.draw path{stroke-dasharray:var(--len,120);stroke-dashoffset:var(--len,120);transition:stroke-dashoffset .7s ease}
.draw.on path{stroke-dashoffset:0}
.fork{margin:4px 0 0 14px;display:flex;flex-direction:column;gap:6px}
.def{display:flex;flex-direction:column;gap:2px}
.def .what{padding-left:1.1em}
.foot{display:flex;align-items:center;gap:10px;margin-top:26px;flex-wrap:wrap}
.foot button,.foot a{font:inherit;font-size:.9em;color:var(--ink);background:transparent;border:2px solid var(--ink);border-radius:255px 12px 225px 12px/12px 225px 12px 255px;padding:2px 16px;cursor:pointer;text-decoration:none}
.foot button:disabled{opacity:.3;cursor:default}
.foot button:focus-visible,.foot a:focus-visible{outline:2px dashed var(--ink);outline-offset:3px}
.foot .grow{flex:1}
.num{color:var(--soft);font-size:.85em}
@media (max-width:480px){body{font-size:19px}.kv{grid-template-columns:6em minmax(0,1fr)}}
@media (prefers-reduced-motion: reduce){*{transition:none!important}}
"""

SCREEN_ENGINE = r"""
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pageEl = document.getElementById('page');
let cur = 0, run = 0;
async function show(i){
  const my = ++run; cur = i;
  pageEl.innerHTML = P[i];
  document.getElementById('num').textContent = `${i + 1}/${P.length}`;
  document.getElementById('back').disabled = i === 0;
  document.getElementById('next').disabled = i === P.length - 1;
  try { history.replaceState(null, '', '#p' + (i + 1)); } catch (e) {}
  for (const el of pageEl.querySelectorAll('.r')) {
    if (my !== run) return;
    if (RM) { el.classList.add('on'); continue; }
    await new Promise((r) => requestAnimationFrame(r));
    el.classList.add('on');
    await new Promise((r) => setTimeout(r, el.classList.contains('arrow') ? 480 : 320));
  }
}
document.getElementById('back').onclick = () => cur > 0 && show(cur - 1);
document.getElementById('next').onclick = () => cur < P.length - 1 && show(cur + 1);
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' && cur < P.length - 1) show(cur + 1);
  else if (e.key === 'ArrowLeft' && cur > 0) show(cur - 1);
});
const m = /^#p(\d+)$/.exec(location.hash);
show(m ? Math.min(P.length, Math.max(1, +m[1])) - 1 : 0);
"""


def screen_html(name, label, pages):
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{TOUR}: {label}</title>
{FONTS}
<style>{SCREEN_CSS}{EXTRA_CSS}</style></head><body>
<div class="sheet">
  <div class="page" id="page" aria-live="polite"></div>
  <div class="foot">
    <button id="back" aria-label="Previous page (left arrow)">← back</button>
    <button id="next" aria-label="Next page (right arrow)">next →</button>
    <span class="grow"></span>
    <a href="index.html">{INDEX_LINK}</a>
    <span class="num" id="num"></span>
  </div>
</div>
<script>
{HELPERS}
{EXTRA_JS}
{pages}
{SCREEN_ENGINE}
</script></body></html>
"""


# ---------- the printable version: every page on its own A5 sheet ----------
PRINT_CSS = r"""
@page{size:A5 portrait;margin:0}
:root{--ink:#111;--soft:#5d6168;--mark:#ffe98a;--hand:"Kalam","Segoe Print",cursive;--mono:"IBM Plex Mono",Consolas,monospace}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:400 15.5px/1.45 var(--hand)}
.sheet{width:148mm;height:210mm;padding:13mm 13mm 9mm;display:flex;flex-direction:column;break-after:page;overflow:hidden}
.sheet:last-child{break-after:auto}
.page{flex:1;min-height:0}
.foot{display:flex;justify-content:space-between;font-size:.8em;color:var(--soft);border-top:1px solid #ccc;padding-top:4px}
h1{font-weight:700;font-size:1.6em;line-height:1.2;margin:0 0 16px;display:inline-block;padding-bottom:3px;background:linear-gradient(var(--ink),var(--ink)) left bottom/100% 2px no-repeat}
p{margin:0}
.m{font-family:var(--mono);font-size:.74em}
.soft{color:var(--soft)}
.hl{background:var(--mark);border-radius:4px;padding:0 4px}
.box{border:2.2px solid var(--ink);border-radius:255px 14px 225px 14px/14px 225px 14px 255px;padding:11px 16px}
.rows{display:flex;flex-direction:column;gap:9px}
.kv{display:grid;grid-template-columns:6.6em minmax(0,1fr);gap:8px}
.kv b{font-weight:700;overflow-wrap:anywhere}
.chain{display:flex;flex-direction:column;align-items:flex-start}
.arrow{display:flex;align-items:center;gap:10px;margin:1px 0 1px 22px;min-height:30px}
.arrow svg{flex:0 0 auto;overflow:visible}
svg path{fill:none;stroke:var(--ink);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.fork svg,.what svg,.r>svg{vertical-align:middle;margin:0 4px}
.fork{margin:3px 0 0 12px;display:flex;flex-direction:column;gap:4px}
.def{display:flex;flex-direction:column;gap:2px}
.def .what{padding-left:1.1em}
"""


def print_html(label, pages):
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>{TOUR}: {label}</title>
{FONTS.replace('display=swap', 'display=block')}
<style>{PRINT_CSS}{EXTRA_CSS}</style></head><body>
<script>
{HELPERS}
{EXTRA_JS}
{pages}
document.body.innerHTML = P.map((html, i) =>
  `<section class="sheet"><div class="page">${{html.replace(/style="margin-top:(\\d+)px"/g, (m, n) => `style="margin-top:${{Math.round(n * .75)}}px"`)}}</div>` +
  `<div class="foot"><span>{TOUR} · {label}</span><span>${{i + 1}}/${{P.length}}</span></div></section>`).join('');
// shorter arrows on paper
document.querySelectorAll('.arrow svg').forEach((s) => {{ s.setAttribute('height', '24'); }});
document.fonts.ready.then(() => {{
  const over = [...document.querySelectorAll('.page')].map((p, i) => p.scrollHeight > p.clientHeight + 1 ? i + 1 : 0).filter(Boolean);
  document.title = 'OVERFLOW:' + over.join(',');
}});
</script></body></html>
"""


def edge(args, profile):
    return subprocess.run([EDGE, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}", "--virtual-time-budget=10000", *args],
                          capture_output=True, text=True, encoding="utf-8", errors="replace")


def build_one(name, label, tmp):
    pages = (HERE / "pages" / f"{name}.js").read_text(encoding="utf-8")
    (HERE / "html").mkdir(exist_ok=True)
    (HERE / "pdf").mkdir(exist_ok=True)
    (HERE / "html" / f"{name}.html").write_text(screen_html(name, label, pages), encoding="utf-8")
    src = tmp / f"{name}.html"
    src.write_text(print_html(label, pages), encoding="utf-8")
    dom = edge(["--dump-dom", src.as_uri()], tmp / "p1").stdout
    over = dom.split("<title>", 1)[1].split("</title>", 1)[0] if "<title>" in dom else "?"
    edge(["--no-pdf-header-footer", f"--print-to-pdf={HERE / 'pdf' / (name + '.pdf')}", src.as_uri()], tmp / "p2")
    return over


INDEX = r"""<title>Code Tour</title>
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
li a.f{font-family:var(--mono);font-size:.8em;color:var(--ink)}
li .n{color:var(--soft);font-size:.8em}
li a.pdf{font-size:.8em;color:var(--soft)}
a:focus-visible{outline:2px dashed var(--ink);outline-offset:3px}
.all{display:inline-block;margin-top:14px;font:inherit;color:var(--ink);border:2px solid var(--ink);border-radius:255px 12px 225px 12px/12px 225px 12px 255px;padding:2px 16px;text-decoration:none}
</style>
<div class="sheet">
<h1>Code tour</h1>
<p>Every file of Page and Mail Assistant, in plain words: what it contains, how it works, and where to look when something goes wrong.</p>
<p class="soft" style="margin-top:8px">In the order a click on Send travels. Each file has a web version and a printable A5 PDF.</p>
<a class="all" href="pdf/all.pdf">all files in one PDF (__TOTAL__ pages)</a>
__GROUPS__
</div>
"""


def build_index(counts):
    groups = []
    for g in GROUPS:
        items = "".join(f'<li><a class="f" href="{n}.html">{lab}</a><span class="n">{counts[n]} pages</span><a class="pdf" href="pdf/{n}.pdf">pdf</a></li>'
                        for n, lab, gr in FILES if gr == g and n in counts)
        groups.append(f"<h2>{g}</h2><ul>{items}</ul>")
    html = INDEX.replace("__GROUPS__", "\n".join(groups)).replace("__TOTAL__", str(sum(counts.values())))
    (HERE / "index.html").write_text(html, encoding="utf-8")


def main():
    wanted = set(sys.argv[1:])
    tmp = pathlib.Path(tempfile.mkdtemp())
    for name, label, _ in FILES:
        if wanted and name not in wanted:
            continue
        print(f"{label:24} overflow pages: {build_one(name, label, tmp).replace('OVERFLOW:', '') or 'none'}")
    from pypdf import PdfReader
    counts = {n: len(PdfReader(HERE / "pdf" / f"{n}.pdf").pages) for n, _, _ in FILES if (HERE / "pdf" / f"{n}.pdf").exists()}
    writer = PdfWriter()
    for n, _, _ in FILES:
        if n in counts:
            writer.append(str(HERE / "pdf" / f"{n}.pdf"))
    with open(HERE / "pdf" / "all.pdf", "wb") as f:
        writer.write(f)
    build_index(counts)
    print("pages:", sum(counts.values()), "files:", len(counts))


if __name__ == "__main__":
    main()

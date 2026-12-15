"""Stage 2, step 3b: label every page of the newest run, 3 times, in separate AI calls. No searches.
First the full pages are downloaded and the parts about the author picked (agent/fullpage.py)."""
import json
import time

from agent.checks import TRUSTED_KINDS, site
from agent.config import ROOT
from agent.runs import newest_run, slug_from_args
from agent.guide import numbered
from agent.fetch import Fetcher
from agent.fullpage import download_full_pages, pick_about_author
from agent.labels import label_sources

path = newest_run(slug_from_args())
run = json.loads(path.read_text(encoding="utf-8"))
print(f"run: {path.name} ({len(run['pages'])} pages)\n")

# A. download the full pages (author box, byline, author tag), once per run
t0 = time.perf_counter()
if not any("full_text" in p for p in run["pages"].values()):
    for note in download_full_pages(run, Fetcher()):
        print(note)
    path.write_text(json.dumps(run, ensure_ascii=False, indent=1), encoding="utf-8")
t_download = time.perf_counter() - t0
got = sum(1 for p in run["pages"].values() if "full_text" in p)
print(f"full pages: {got} of {len(run['pages'])} downloaded, "
      f"{sum(1 for p in run['pages'].values() if p.get('author'))} with an author tag\n")

# B. pick the parts about the author, by meaning
t0 = time.perf_counter()
about, note = pick_about_author({s["id"]: s.get("full_text") or s["text"] for s in numbered(run)})
if note:
    print(note)
t_pick = time.perf_counter() - t0

# C. label
t0 = time.perf_counter()
labels, raws, failed = label_sources(run, about=about)
t_labels = time.perf_counter() - t0
for why in failed:
    print(f"a labelling run failed and was left out (its cost is not counted below): {why}")
for s in numbered(run):
    lab = labels.get(s["id"])
    mark = "TRUSTED  " if lab and lab["kind"] in TRUSTED_KINDS else "untrusted"
    print(f"[{s['id']:>2}] {mark} {lab['kind'] if lab else 'NOT LABELLED'}: {site(s['url'])}")
    if lab:
        same = len(set(lab["runs"])) == 1
        print(f"      runs: {'all the same' if same else ' / '.join(lab['runs'])}")
        print(f"      who: {lab.get('who') or '-'} | expertise: {lab.get('expertise') or '-'} | "
              f"purpose: {lab.get('purpose', '-')}")
        print(f"      proof check: {lab['trust_why']}")

run["labels"] = {str(k): v for k, v in labels.items()}
path.write_text(json.dumps(run, ensure_ascii=False, indent=1), encoding="utf-8")
cost = sum(((r.response_metadata or {}).get("token_usage") or {}).get("cost") or 0 for r in raws)
trusted = sum(1 for v in labels.values() if v["kind"] in TRUSTED_KINDS)
differ = sum(1 for v in labels.values() if len(set(v["runs"])) > 1)
print(f"\n{trusted} of {len(run['pages'])} pages trusted. {differ} pages got different kinds in different runs.")
print(f"cost of {len(raws)} runs: US${cost:.5f}. labels saved into {path.name}")
print(f"TIME: download {t_download:.0f} s, picking {t_pick:.0f} s, labels {t_labels:.0f} s")

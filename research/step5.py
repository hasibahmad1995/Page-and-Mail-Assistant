"""Stage 2, step 5: our code checks the newest guide draft with the reliability loop. No AI, no cost."""
import json
from collections import Counter

from agent.checks import check_guide, copy_groups, site
from agent.config import ROOT
from agent.runs import newest_run, slug_from_args

run_path = newest_run(slug_from_args())
path = run_path.with_name(run_path.stem + "-guide.json")
guide = json.loads(path.read_text(encoding="utf-8"))
run = json.loads(run_path.read_text(encoding="utf-8"))
pages = {url: p["text"] for url, p in run["pages"].items()}
by_id = {s["id"]: s for s in guide["sources"]}
group = copy_groups({s["url"]: pages.get(s["url"], "") for s in guide["sources"]})
print(f"guide: {path.name}\n")

try:
    checked = check_guide(guide, pages)
except ValueError as e:
    raise SystemExit(f"1. FORMAT: wrong, guide refused: {e}")
print("1. FORMAT: ok")

removed = checked["removed_evidence"]
total = sum(len(r["evidence"]) for rules in guide["rules"].values() for r in rules)
print(f"\n2. QUOTES: {total - len(removed)} of {total} passed. Removed, by reason:")
for why, n in Counter(x["why"] for x in removed).most_common():
    print(f"   {n} x {why}")
for x in removed:
    if x["why"].startswith("quote not found") or x["why"].startswith("invented"):
        print(f"   invented: [{x['source']}] \"{x['quote']}\"")

why = {d["rule"]: d["why"] for d in checked["discarded_rules"]}
print("\n3. RULES")
for section in guide["rules"]:
    for r in guide["rules"][section]:
        k = next((x for x in checked["rules"][section] if x["rule"] == r["rule"]), None)
        if k:
            n_sources = len({group[by_id[e["source"]]["url"]] for e in k["evidence"]})
            print(f"   kept      {section}: {r['rule']}  ({n_sources} trusted sources with different content, answers {k['answers']})")
        else:
            print(f"   DISCARDED {section}: {r['rule']}  ({why[r['rule']]})")

print(f"\n4. SOURCES IN THE CHECKED GUIDE: {len(checked['sources'])} (only ones that back something kept)")
for s in checked["sources"]:
    print(f"   [{s['id']}] {s['kind']}: {site(s['url'])}")

out = path.with_name(path.name.replace("-guide", "-checked"))
out.write_text(json.dumps(checked, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"\nsaved: {out.relative_to(ROOT)}")

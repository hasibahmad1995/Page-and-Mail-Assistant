"""Stage 2, step 4: questions -> answers per trusted page -> merge into rules. No searches, no Tavily credits."""
import json
import time

from agent.config import ROOT
from agent.runs import newest_run, slug_from_args
from agent.guide import build_guide, check_answers, extract_answers, merge_answers, numbered, trusted_pages

path = newest_run(slug_from_args())
run = json.loads(path.read_text(encoding="utf-8"))
print(f"run: {path.name} ({len(run['pages'])} pages, {len(trusted_pages(run))} trusted)\n")


def cost(raw):
    return ((raw.response_metadata or {}).get("token_usage") or {}).get("cost") or 0


# The answers are saved as soon as they exist, so a failed merge does not throw them away.
# If they are already saved for this run, they are reused and cost nothing.
# Delete the -answers.json file to make new ones (e.g. after the labels change).
saved = path.with_name(path.stem + "-answers.json")
if saved.exists():
    notes = json.loads(saved.read_text(encoding="utf-8"))
    answers, raws = notes["answers"], []
    print(f"answers reused from {saved.name} (no cost)")
else:
    t0 = time.perf_counter()
    answers, raws, failed = extract_answers(run)
    print(f"TIME: answers {time.perf_counter() - t0:.0f} s")
    for f in failed:
        print(f"page {f['source']} SKIPPED: {f['why']}")
    saved.write_text(json.dumps({"answers": answers, "failed": failed},
                                ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"answers saved: {saved.name}, cost US${sum(cost(r) for r in raws):.5f}")
pages_by_id = {s["id"]: s["text"] for s in numbered(run)}
kept, removed = check_answers(answers, pages_by_id)
print(f"1. ANSWERS: {len(answers)} from the trusted pages. {len(kept)} have a real quote. Removed:")
for a in removed:
    print(f"   [page {a['source']}] {a['why']}: \"{a['quote']}\"")
for q_no, q in enumerate(run["questions"], 1):
    print(f"   question {q_no}: {sum(1 for a in kept if a['question'] == q_no)} answers")

t1 = time.perf_counter()
merged, raw = merge_answers(run, kept)
print(f"TIME: merge {time.perf_counter() - t1:.0f} s")
guide = build_guide(run, kept, merged)

print("\n2. RULES FROM THE MERGE")
for section in ("content", "tone"):
    for n, r in enumerate(guide["rules"][section], 1):
        print(f"{section} {n}. {r['rule']}   (answers question {', '.join(map(str, r['answers'])) or 'none'})")
        for e in r["evidence"]:
            print(f"     [{e['source']}] \"{e['quote']}\"")

print("\n3. DISAGREEMENTS")
for d in guide["disagreements"]:
    print(f"   - {d['point']} (pages {sorted({e['source'] for e in d['evidence']})})")

out = path.with_name(path.stem + "-guide.json")
out.write_text(json.dumps({**guide, "all_answers": answers}, ensure_ascii=False, indent=1), encoding="utf-8")
total = sum(cost(r) for r in raws) + cost(raw)
print(f"\ncost: US${total:.5f} ({len(raws)} page calls + 1 merge call)")
print(f"saved: {out.relative_to(ROOT)}")

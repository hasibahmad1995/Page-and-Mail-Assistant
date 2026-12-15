"""Latency test: the same saved run is labelled and turned into a guide by each setup in agent/setups.py.

No searches and no downloads: the full pages and the picked author parts are made once and shared, so only the
model and its thinking differ. Results go to data/experiments/.
Usage: python compare.py [run date-time] [setups]     e.g. python compare.py 20261202-030955 ABCD
"""
import copy
import json
import sys
import time

from agent.checks import TRUSTED_KINDS, check_guide
from agent.config import ROOT
from agent.fullpage import pick_about_author
from agent.guide import (MERGE_MAX_OUT, MERGE_THINK, build_guide, check_answers, extract_answers, merge_answers,
                         numbered)
from agent.labels import MAX_OUT, THINK, label_sources
from agent.llm import make_model
from agent.setups import SETUPS

RUN = sys.argv[1] if len(sys.argv) > 1 else "20261202-030955"
WHICH = sys.argv[2] if len(sys.argv) > 2 else "ABCD"
path = ROOT / "data" / "runs" / f"reference-request-{RUN}.json"
base = json.loads(path.read_text(encoding="utf-8"))
out_dir = ROOT / "data" / "experiments"
out_dir.mkdir(parents=True, exist_ok=True)

about, note = pick_about_author({s["id"]: s.get("full_text") or s["text"] for s in numbered(base)})
print(f"run {path.name}: {len(base['pages'])} pages. {note}")


def cost(raws) -> float:
    return sum(((r.response_metadata or {}).get("token_usage") or {}).get("cost") or 0 for r in raws)


def models(setup):
    """(label model, answer model, merge model)."""
    if setup["reasoning"] is None:                         # today's setup: each step keeps its own limits
        return (make_model(think=THINK, max_out=MAX_OUT), make_model(),
                make_model(think=MERGE_THINK, max_out=MERGE_MAX_OUT))

    def m(out):
        return make_model(model=setup["model"], reasoning=setup["reasoning"], max_out=out)
    return m(16_000), m(16_000), m(40_000)


rows = []
for name in WHICH:
    s = SETUPS[name]
    print(f"\n===== {name}: {s['about']}")
    label_m, answer_m, merge_m = models(s)
    run = copy.deepcopy(base)
    run.pop("labels", None)
    row = {"setup": name, "about": s["about"], "time": {}, "cost": {}}
    try:
        t = time.perf_counter()
        labels, raws, failed = label_sources(run, model=label_m, about=about, steps=s["steps"])
        row["time"]["labels"], row["cost"]["labels"] = time.perf_counter() - t, cost(raws)
        run["labels"] = {str(k): v for k, v in labels.items()}
        row["trusted"] = [i for i, v in sorted(labels.items()) if v["kind"] in TRUSTED_KINDS]
        row["runs_disagree"] = sum(1 for v in labels.values() if len(set(v["runs"])) > 1)
        row["label_runs_failed"] = len(failed)
        print(f"labels {row['time']['labels']:.0f} s: trusted pages {row['trusted']}, "
              f"{row['runs_disagree']} pages with different kinds, {len(failed)} runs failed")

        t = time.perf_counter()
        answers, raws, failed = extract_answers(run, model=answer_m, steps=s["steps"])
        row["time"]["answers"], row["cost"]["answers"] = time.perf_counter() - t, cost(raws)
        kept, _ = check_answers(answers, {p["id"]: p["text"] for p in numbered(run)})
        row["answers"], row["answers_kept"], row["answer_calls_failed"] = len(answers), len(kept), len(failed)
        print(f"answers {row['time']['answers']:.0f} s: {len(kept)} of {len(answers)} have a real quote, "
              f"{len(failed)} calls failed")

        t = time.perf_counter()
        merged, raw = merge_answers(run, kept, model=merge_m, steps=s["steps"])
        row["time"]["merge"], row["cost"]["merge"] = time.perf_counter() - t, cost([raw])
        checked = check_guide(build_guide(run, kept, merged),
                              {p["url"]: p["text"] for p in numbered(run)})
        row["rules_kept"] = sum(len(v) for v in checked["rules"].values())
        row["rules_dropped"] = len(checked["discarded_rules"])
        print(f"merge {row['time']['merge']:.0f} s: {row['rules_kept']} rules kept, {row['rules_dropped']} dropped")
        (out_dir / f"compare-{RUN}-{name}.json").write_text(
            json.dumps({**row, "labels": run["labels"], "guide": checked}, ensure_ascii=False, indent=1),
            encoding="utf-8")
    except Exception as e:                                 # noqa: BLE001  one setup failing must not stop the rest
        row["error"] = f"{type(e).__name__}: {str(e)[:300]}"
        print("FAILED:", row["error"])
    rows.append(row)

print("\n\nsetup | labels s | answers s | merge s | total s | cost US$ | trusted | disagree | rules kept")
for r in rows:
    tt, cc = r["time"], r["cost"]
    print(f"{r['setup']}     | {tt.get('labels', 0):8.0f} | {tt.get('answers', 0):9.0f} | {tt.get('merge', 0):7.0f} | "
          f"{sum(tt.values()):7.0f} | {sum(cc.values()):8.4f} | {len(r.get('trusted', [])):7} | "
          f"{r.get('runs_disagree', '-'):>8} | {r.get('rules_kept', '-'):>10}"
          + (f"   ERROR {r['error'][:80]}" if "error" in r else ""))
(out_dir / f"compare-{RUN}-summary.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")

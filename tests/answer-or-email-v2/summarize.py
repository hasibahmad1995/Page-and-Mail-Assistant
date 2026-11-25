"""Score of one run: right per group, routes taken, and every miss.
usage: server\\.venv\\Scripts\\python tests\\answer-or-email-v2\\summarize.py tests\\answer-or-email-v2\\results\\replies-qwen-tools.jsonl
"""
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path


def summarize(path):
    rows = [json.loads(line) for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]
    scored = [r for r in rows if r["expect"] != "x"]   # "x": either answer is fine, not scored
    groups = defaultdict(lambda: [0, 0])
    for r in scored:
        groups[r["group"]][1] += 1
        groups[r["group"]][0] += bool(r["ok"])
    ok = sum(bool(r["ok"]) for r in scored)
    ms = sum(r.get("ms") or 0 for r in scored)
    errors = sum(1 for r in scored if r.get("error"))
    print(path, "%d/%d" % (ok, len(scored)), "%d%%" % round(100 * ok / len(scored)),
          "avg", "%ds" % round(ms / len(rows) / 1000), "errors", errors)
    for g, (right, n) in groups.items():
        print("   ", g, "%d/%d" % (right, n))
    print(dict(Counter((r.get("route") or "-") + ">" + (r.get("where") or r.get("error")) for r in scored)))
    for r in scored:
        if not r["ok"]:
            print(" FAIL", r["group"], "|", r["text"], "|", r.get("route"), ">", r.get("where") or r.get("error"))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")   # messages with emoji, on the Windows console
    summarize(sys.argv[1])

"""Exact McNemar test between two setups that answered the same messages.
usage: server\\.venv\\Scripts\\python tests\\answer-or-email-v2\\mcnemar.py   (prints the comparisons in the project log, chapter 21)

Only the messages where the two setups disagree count: b = only the first was right, c = only the second.
If both setups were equally good, each disagreement would be a coin flip, so the two-sided p-value is the chance
that a fair coin splits b + c flips at least as unevenly: a binomial test with p = 0.5.
"""
import json
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

from scipy.stats import binomtest

RESULTS = Path(__file__).parent / "results"


def load(cfg):
    rows = [json.loads(line) for line in (RESULTS / ("replies-" + cfg + ".jsonl")).read_text(encoding="utf-8").splitlines() if line.strip()]
    return {r["text"]: r for r in rows if r["expect"] != "x"}


def mcnemar(b, c):
    return binomtest(min(b, c), b + c, 0.5).pvalue if b + c else 1.0


def compare(label, x, y, keep):
    b = c = n = 0
    for text, rx in x.items():
        ry = y.get(text)
        if not ry or not keep(rx):
            continue
        n += 1
        b += bool(rx["ok"]) and not ry["ok"]
        c += (not rx["ok"]) and bool(ry["ok"])
    p = Decimal(mcnemar(b, c)).quantize(Decimal("0.001"), ROUND_HALF_UP)   # 0.0625 -> 0.063, as printed before
    print("%-40s n=%d  only 1st right: %d  only 2nd right: %d  p = %s" % (label, n, b, c, p))


if __name__ == "__main__":
    tool, marker, phi3 = load("qwen-tools"), load("qwen-marker"), load("phi3")

    def everything(r):
        return True

    def by_model(r):
        return not r["words"]   # the word check (removed 29 Nov) did not decide

    compare("qwen3 tool vs qwen3 marker, all", tool, marker, everything)
    compare("  only messages the AI decided", tool, marker, by_model)
    compare("  ... where an email was wanted", tool, marker, lambda r: by_model(r) and r["expect"] == "e")
    compare("  ... where an answer was wanted", tool, marker, lambda r: by_model(r) and r["expect"] == "a")
    compare("qwen3 marker vs phi3, all", marker, phi3, everything)
    compare("qwen3 tool vs phi3, all", tool, phi3, everything)
    if (RESULTS / "replies-qwen-router.jsonl").exists():
        router = load("qwen-router")
        compare("qwen3 with word check vs router only, all", tool, router, everything)
        compare("  ... where the word check had decided", tool, router, lambda r: r["words"])

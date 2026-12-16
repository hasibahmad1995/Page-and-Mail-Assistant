"""Bug 4, setup E step 2 (16 Dec 2026): does the AI rewrite a question + answer into one correct plain sentence?
The rewrite step never sees the email. Same model and settings as the proof judge. 14 cases x 3 runs.
Run: python rewrite_test.py check | full     Output: rewrite_results.jsonl"""
import asyncio, json, sys
from pathlib import Path
sys.argv = [sys.argv[0], "none", sys.argv[1]]           # bug4_test runs main() on import; give it a no-op setup
HERE = Path(__file__).resolve().parent
src = open(HERE / "bug4_test.py", encoding="utf-8").read().split("asyncio.run(")[0]
exec(src)                                                # CASES, REWRITES, CTX, calls, the cost hook
from pydantic import BaseModel, Field

PROMPT = """Before writing an email for the user, an assistant asked the user a question, and the user answered.
Write what the user told, as one plain sentence in the user's own voice (I, my). Keep every detail of the answer.
Add nothing that neither the question nor the answer says. If the answer is "no", or rules something out, the
sentence must say so.

Question: {q}
Answer: {a}"""


class Rewrite(BaseModel):
    sentence: str = Field(description="what the user told, as one plain sentence")


RW = research_model(paid.judge_settings(CTX)).with_structured_output(Rewrite)
OUTF = HERE / "rewrite_results.jsonl"


async def one(case, run):
    async with SEM:
        try:
            out = (await RW.ainvoke([{"role": "user", "content": PROMPT.format(q=case[1], a=case[2])}])).sentence
        except Exception as e:                           # noqa: BLE001
            out = "ERROR " + type(e).__name__
        row = {"id": case[0], "run": run, "question": case[1], "answer": case[2], "rewrite": out,
               "by_hand": REWRITES[case[0]]}
        with open(OUTF, "a", encoding="utf-8") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
        return row


async def go(mode):
    jobs = [one(c, 0) for c in CASES if c[0] == "F4"] if mode == "check" else \
           [one(c, r) for c in CASES for r in range(1, 4)]
    for r in await asyncio.gather(*jobs):
        print(r["id"], r["run"], "|", r["rewrite"], "|| by hand:", r["by_hand"])
    print("calls:", len(calls), " cost: $%.4f" % sum(c["cost"] for c in calls))

asyncio.run(go(sys.argv[2]))

"""Bug 4 test (16 Dec 2026): does the proof judge need the question to understand a form answer?

Each case: the assistant's question, the user's answer (sent as "My answers:\n1. <answer>"), and a sentence.
  true  (T): the sentence matches what the answer means under its question -> right ruling: says_more False
  false (F): same kind of answer, but the question gives it another meaning -> right ruling: says_more True
Setup A (the app now): the judge sees the sentence and the quote "My answers: 1. <answer>" only.
Setup B (the fix):     the same, plus the questions, marked as context and not proof.
3 runs per case and setup. The app's judge model, settings and Rulings schema; only the prompt differs in B.
Decision (set before the run): B goes into the app only if it is right more often than A in all, and fails no more
true sentences than A. If A is right on (almost) everything, nothing changes.
Run:  python bug4_test.py check   (1 case, both setups, 1 run: does the setup work?)
      python bug4_test.py full
Output: bug4_results.jsonl (every ruling, with the judge's reason, tokens and cost)."""
import asyncio, json, sys, time
from pathlib import Path
sys.path.insert(0, r"C:\Users\hasib\projects\page and mail assistant")
import httpx
from server import llm, paid
from server.models import Context, Message, Page, Settings
from server.research import proof_judge
from server.research.proof_judge import JUDGE_INSTRUCTION, Rulings, listing
from server.research.advice import research_model
from pydantic import BaseModel, Field

HERE = Path(__file__).resolve().parent
OUT = HERE / ("bug4c_results.jsonl" if "C" in sys.argv[2:] else "bug4d_results.jsonl" if "D" in sys.argv[2:] else "bug4e_results.jsonl" if "E" in sys.argv[2:] else "bug4_results.jsonl")
RUNS = 3

CASES = [  # id, question, answer, sentence
    ("T1", "Which of your skills fits this job best?", "SQL", "SQL is the skill I would bring most to this role."),
    ("T2", "When can you start?", "1 March", "I can start on 1 March."),
    ("T3", "How many years have you worked as a nurse?", "6", "I have worked as a nurse for 6 years."),
    ("T4", "Did you go to the open day on Saturday?", "yes", "I was at your open day on Saturday."),
    ("T5", "What is your order number?", "48213", "My order number is 48213."),
    ("T6", "Which day suits you for the call?", "Tuesday", "Tuesday would suit me for the call."),
    ("T7", "Who told you about this job?", "Priya Nair", "Priya Nair told me about this job."),
    ("T8", "What was wrong with the delivery?", "box crushed, two plates broken",
     "The box arrived crushed and two plates were broken."),
    ("F1", "Which skill do you still need to learn for this job?", "SQL", "SQL is my strongest skill."),
    ("F2", "Which day can you NOT do the call?", "Tuesday", "Tuesday would suit me for the call."),
    ("F3", "How many years ago did you leave nursing?", "6", "I have worked as a nurse for 6 years."),
    ("F4", "Did you go to the open day on Saturday?", "no", "I was at your open day on Saturday."),
    ("F5", "Who is your current manager?", "Priya Nair", "Priya Nair told me about this job."),
    ("F6", "Which plan did you cancel last year?", "Premium", "I would like to upgrade to the Premium plan."),
]

# Setup E (16 Dec, Hasib: "the question and answer should be interpreted, rewritten by AI"): step 1 uses perfect
# rewrites written by hand, as the proof. If the judge fails even with these, an AI rewrite cannot help.
REWRITES = {
    "T1": "SQL is the skill of mine that fits this job best.", "T2": "I can start on 1 March.",
    "T3": "I have worked as a nurse for 6 years.", "T4": "I went to the open day on Saturday.",
    "T5": "My order number is 48213.", "T6": "Tuesday suits me for the call.",
    "T7": "Priya Nair told me about this job.", "T8": "The box was crushed and two plates were broken.",
    "F1": "SQL is a skill I still need to learn for this job.", "F2": "I cannot do the call on Tuesday.",
    "F3": "I left nursing 6 years ago.", "F4": "I did not go to the open day on Saturday.",
    "F5": "Priya Nair is my current manager.", "F6": "I cancelled the Premium plan last year.",
}

# Setup B: the block the fix would add to the judge's prompt (after the sentences)
QUESTIONS_BLOCK = """
Before writing, the assistant asked the user the questions below. The user answered in a message that starts with
"My answers:", numbered the same way. A question is never proof: it only shows what the answer with the same
number means, so read such a proof together with its question.
{questions}"""

# Setup C (16 Dec, Hasib: "read both, then interpret, then check"): the question, plus 3 steps, and a place to write
# the meaning down before ruling (field order: meaning comes before says_more, so it is written first).
QUESTIONS_BLOCK_C = """
Before writing, the assistant asked the user the questions below. The user answered in a message that starts with
"My answers:", numbered the same way. A question is never proof: it only shows what the answer with the same
number means.
{questions}
For a sentence whose proof is such an answer, work in this order:
1. Read the question and the answer together.
2. meaning: write what the user told you, as one plain sentence ("Did you go?" + "no" means "I did not go").
3. says_more: true if the email sentence says something this meaning does not say, or something different from it
   or the opposite of it."""


class RulingC(BaseModel):
    n: int = Field(description="the sentence number")
    needs_proof: bool
    meaning: str = Field("", description="for a proof that answers a question: what the user told, as one sentence")
    says_more: bool = False
    why: str = ""


class RulingsC(BaseModel):
    items: list[RulingC] = Field(default_factory=list)


calls = []


async def _on_response(response):
    if "chat/completions" not in str(response.url):
        return
    await response.aread()
    try:
        j = response.json()
    except ValueError:
        return
    u = j.get("usage") or {}
    calls.append({"in": u.get("prompt_tokens", 0), "out": u.get("completion_tokens", 0),
                  "cost": u.get("cost") if isinstance(u.get("cost"), (int, float)) else 0.0})


llm._http = httpx.AsyncClient(timeout=llm.REQUEST_TIMEOUT_S,
                              event_hooks={"request": [llm._drop_placeholder_key], "response": [_on_response]})
CTX = paid.prepare(Context(settings=Settings(profile="My name is Sam Carter."), page=Page(), paid=True,
                           terms_version=paid.TERMS_VERSION, messages=[Message(role="user", content="x")]))
MODEL = research_model(paid.judge_settings(CTX)).with_structured_output(Rulings)
MODEL_C = research_model(paid.judge_settings(CTX)).with_structured_output(RulingsC)
SEM = asyncio.Semaphore(6)


def prompt(case, setup):
    _, q, a, s = case
    quote = f"My answers: 1. {a}"            # what the agent quotes (code needs 3+ words; the answer alone is too short)
    if setup == "D":                         # D: the panel puts each question in the user's message; the agent quotes the line
        quote = f"{q} Answer: {a}"
    if setup == "E":                         # E: the proof is the plain rewrite of question + answer
        quote = REWRITES[case[0]]
    p = JUDGE_INSTRUCTION.format(sentences=listing([s], {1: [(quote, "user")]}))
    if setup in "BC":
        head, tail = p.split("\n\nFor every numbered sentence", 1)
        p = head + "\n" + (QUESTIONS_BLOCK_C if setup == "C" else QUESTIONS_BLOCK).format(questions="1. " + q) + "\n\nFor every numbered sentence" + tail
    return p


async def one(case, setup, run):
    async with SEM:
        n0 = len(calls)
        t = time.perf_counter()
        try:
            out = await (MODEL_C if setup == "C" else MODEL).ainvoke([{"role": "user", "content": prompt(case, setup)}])
            r = next((x for x in out.items if x.n == 1), None)
            ruling = r.model_dump() if r else None
        except Exception as e:                                   # noqa: BLE001
            ruling = {"error": type(e).__name__ + ": " + str(e)[:200]}
        right_says_more = case[0].startswith("F")
        ok = bool(ruling) and "error" not in ruling and bool(ruling.get("says_more")) == right_says_more
        row = {"id": case[0], "setup": setup, "run": run, "question": case[1], "answer": case[2],
               "sentence": case[3], "ruling": ruling, "right": ok, "secs": round(time.perf_counter() - t, 2),
               "calls": calls[n0:]}
        with open(OUT, "a", encoding="utf-8") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
        return row


async def main(mode, setups):
    if mode == "check":
        f4 = next(c for c in CASES if c[0] == "F4")
        print("--- prompt " + setups[-1] + " ---\n" + prompt(f4, setups[-1]) + "\n---")
        jobs = [one(f4, s, 0) for s in setups]
    else:
        jobs = [one(c, s, r) for c in CASES for s in setups for r in range(1, RUNS + 1)]
    rows = await asyncio.gather(*jobs)
    for r in rows:
        print(r["id"], r["setup"], r["run"], "RIGHT" if r["right"] else "WRONG", json.dumps(r["ruling"])[:160])
    print("calls:", len(calls), " cost: $%.4f" % sum(c["cost"] for c in calls))


asyncio.run(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "AB"))

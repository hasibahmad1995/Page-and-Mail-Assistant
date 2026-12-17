"""Does the subject writer keep an old subject when it should, and change it when it should? (17 Dec 2026)
Found in draft_typed_test.py: asked only to keep it word for word, it rewrote the subject in 3 of 3 runs for "make it
a bit more friendly". Now it answers keep first, and code keeps the old subject. 3 cases x 3 runs, subject writer only.
Run (from the project folder): server\\.venv\\Scripts\\python tests\\history\\draft-typed\\subject_keep_test.py
Output: subject_keep_results.jsonl next to this script."""
import asyncio, json, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))
import httpx
from server import llm, paid
from server.models import Context, Draft, Message, Page, Settings
from server.research.subject import write_subject

OLD = "Moving our Monday 3pm meeting"
BODY = ("Dear Dana,\n\nI hope your week is going well. I'm stuck at the Lyon office until Wednesday, so I can't make "
        "our Monday 3pm meeting. Would it work for you to move it to Thursday at 10am?\n\nThanks,\nSam")
CONFIRM = "Dear Dana,\n\nGood news: I can make our Monday 3pm meeting after all. See you then.\n\nThanks,\nSam"
CASES = [  # id, the user's latest message, the final body, the right outcome
    ("A keep", "make it a bit more friendly", BODY, "keep"),
    ("B change: asked", "make the subject shorter", BODY, "change"),
    ("C change: no longer fits", "actually i can make monday after all, change it to say that", CONFIRM, "change"),
]
calls = []
# v1 (rows with no version): the keep flag only. v2: plus "a request about tone or length is about the body; when
# unsure, keep it" (Hasib, 17 Dec 2026: keep the old subject when unsure, do not ask).
VERSION = "v2 tone example"


async def _on_response(response):
    if "chat/completions" in str(response.url):
        await response.aread()
        try:
            u = response.json().get("usage") or {}
        except ValueError:
            return
        calls.append(u.get("cost") if isinstance(u.get("cost"), (int, float)) else 0.0)


llm._http = httpx.AsyncClient(timeout=llm.REQUEST_TIMEOUT_S,
                              event_hooks={"request": [llm._drop_placeholder_key], "response": [_on_response]})


def context(asked):
    return paid.prepare(Context(
        settings=Settings(profile="My name is Sam Carter."), paid=True, terms_version=paid.TERMS_VERSION,
        page=Page(title="Corvex – team", url="u", text="Dana Holt, project lead.", emails=[]),
        messages=[Message(role="user", content="write to Dana and move our monday 3pm mtg to thurs 10am, i'm stuck "
                                               "in Lyon till wed"),
                  Message(role="assistant", content="The email is in the draft box."),
                  Message(role="user", content=asked)],
        draft=Draft(subject=OLD, body=BODY)))


async def one(case, run):
    cid, asked, body, want = case
    subject, notes = await write_subject(context(asked), body)
    got = "keep" if subject == OLD else "change"
    row = {"version": VERSION, "case": cid, "run": run, "subject": subject, "notes": notes, "right": got == want}
    with open(HERE / "subject_keep_results.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")
    return row


async def main():
    rows = await asyncio.gather(*[one(c, r) for c in CASES for r in (1, 2, 3)])
    for x in rows:
        print(x["case"], x["run"], "RIGHT" if x["right"] else "WRONG", "|", x["subject"], x["notes"] or "")
    print("right:", sum(x["right"] for x in rows), "of", len(rows), " cost: $%.4f" % sum(calls))


asyncio.run(main())

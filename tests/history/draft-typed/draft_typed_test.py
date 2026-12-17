"""Review finding 5, live (17 Dec 2026): does a sentence the user typed in the draft box survive a change request?

One request: the AI wrote a draft, the user typed one sentence of their own into it, then asked for a change. The
real email agent runs on it twice without the fix (ai_draft unknown: as before, the draft is not the user's words)
and twice with it (the AI's text is known, so the typed sentence is the user's words).
Run (from the project folder):
  server\\.venv\\Scripts\\python tests\\history\\draft-typed\\draft_typed_test.py check   (1 run, with the fix)
  server\\.venv\\Scripts\\python tests\\history\\draft-typed\\draft_typed_test.py full
Output: results.jsonl next to this script."""
import asyncio, json, sys, time
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))
import httpx
from server import llm, paid
from server.models import Context, Draft, Message, Page, Settings
from server.research.email_agent import run_agent

OUT = HERE / "results.jsonl"
TYPED = "I moved to the Lyon team in May, so Thursdays work better for me now."
AI_BODY = ("Dear Dana,\n\nI'm stuck at the Lyon office until Wednesday, so I can't make our Monday 3pm meeting. "
           "Could we move it to Thursday at 10am?\n\nThanks,\nSam")
DRAFT_BODY = AI_BODY.replace("Thursday at 10am?", "Thursday at 10am? " + TYPED)
MESSAGES = [("user", "hey can u write to Dana Holt and move our monday 3pm mtg to thurs maybe 10am? i'm stuck at the "
                     "Lyon office till wed"),
            ("assistant", "The email is in the draft box."),
            ("user", "make it a bit more friendly")]
PAGE = {"title": "Corvex – team", "url": "https://corvex.example/team",
        "text": "Dana Holt, project lead, dana.holt@corvex.example. Office hours on Fridays.",
        "emails": ["dana.holt@corvex.example"]}
calls = []


async def _on_response(response):
    if "chat/completions" not in str(response.url):
        return
    await response.aread()
    try:
        u = response.json().get("usage") or {}
    except ValueError:
        return
    calls.append(u.get("cost") if isinstance(u.get("cost"), (int, float)) else 0.0)


llm._http = httpx.AsyncClient(timeout=llm.REQUEST_TIMEOUT_S,
                              event_hooks={"request": [llm._drop_placeholder_key], "response": [_on_response]})


def context(fixed):
    return paid.prepare(Context(
        settings=Settings(profile="My name is Sam Carter."), page=Page(**PAGE), paid=True,
        terms_version=paid.TERMS_VERSION, messages=[Message(role=r, content=t) for r, t in MESSAGES],
        draft=Draft(to="dana.holt@corvex.example", subject="Moving our Monday 3pm meeting", body=DRAFT_BODY),
        ai_draft=AI_BODY if fixed else None))


async def one(fixed, run):
    n0, t = len(calls), time.perf_counter()
    try:
        r = await run_agent(context(fixed))
    except Exception as e:                                        # noqa: BLE001
        r = {"kind": "error", "text": type(e).__name__ + ": " + str(e)[:200]}
    body = (r.get("email") or {}).get("body", "")
    kept = "Lyon team" in body and "May" in body
    row = {"fixed": fixed, "run": run, "kind": r["kind"], "typed_kept": kept, "subject": (r.get("email") or {}).get("subject"),
           "body": body, "notes": r.get("notes", []), "text": r.get("text", ""), "secs": round(time.perf_counter() - t, 1),
           "cost": round(sum(calls[n0:]), 5)}
    with open(OUT, "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")
    return row


async def main(mode):
    jobs = [one(True, 0)] if mode == "check" else [one(f, r) for f in (False, True) for r in (1, 2)]
    for x in await asyncio.gather(*jobs):
        print(f"fixed={x['fixed']} run={x['run']} {x['kind']} typed sentence kept: {x['typed_kept']}  "
              f"{x['secs']}s ${x['cost']}\n  subject: {x['subject']}\n  " + x["body"].replace("\n", " / ") +
              ("\n  notes: " + " | ".join(x["notes"]) if x["notes"] else "") + (x["text"] and "\n  text: " + x["text"]))
    print("cost: $%.4f" % sum(calls))


asyncio.run(main(sys.argv[1]))

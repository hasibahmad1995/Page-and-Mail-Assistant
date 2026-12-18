"""Does the cap of 3 questions per round cut facts the email needs, and does the agent over-ask without it?
(18 Dec 2026. Hasib: "Agent should ask for any fact it needs from the user. If 6 needed, then 6 question asked.")

before: the app as it is (the prompt says "at most 3 short questions", code keeps the first 3).
after:  no number in the prompt; code keeps at most 10, only as a safety net; the question judge still drops
        questions the email can do without.
The real email agent (GLM) and the real question judge (Haiku), no web advice, first round (no questions asked yet).
The facts each request needs were written below BEFORE any run (needed: the email cannot do its job without it;
arguable: a careful writer might ask). Questions are matched to facts by hand after the run.
Run (from the project folder):
  server\\.venv\\Scripts\\python tests\\history\\question-cap\\question_cap_test.py before check   (1 run)
  server\\.venv\\Scripts\\python tests\\history\\question-cap\\question_cap_test.py before full
Output: results.jsonl next to this script. The runs go at the same time, so the cost printed per run also counts
other runs' calls; only the total at the end is right."""
import asyncio, json, sys, time
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))
import httpx
from server import llm, paid
from server.models import Context, Message, Page, Settings
from server.research import proof_judge
from server.research.email_agent import run_agent

OUT = HERE / "results.jsonl"
PROFILE = "My name is Sam Carter. I live in Helsinki."
# id, the user's message, page title, page text, needed facts, arguable facts
CASES = [
    ("M1 hotel", "write to the hotel to book a room for me", "Hotel Lindenhof – rooms",
     "Hotel Lindenhof, Bern. Single, double and family rooms. Breakfast included. "
     "Reservations: reservations@lindenhof.example",
     ["check-in date", "check-out date", "number of guests", "room type"], ["arrival time", "special requests"]),
    ("M2 garage", "email the garage to book a service for my car", "AutoFix Garage",
     "AutoFix Garage, Espoo. We service all makes and models. Appointments: service@autofix.example",
     ["car make and model", "what service or problem", "preferred date or time"],
     ["registration number", "mileage"]),
    ("M3 lost item", "i lost something on the train, write to them", "Nordic Rail – lost and found",
     "Nordic Rail lost and found. Email lost@nordicrail.example. Tell us the date, the train or route, the item "
     "and a description of it.",
     ["date", "train or route", "the item", "a description of it"], ["seat or carriage", "how to contact you"]),
    ("M4 restaurant", "book a table for my team dinner", "Trattoria Sole",
     "Trattoria Sole, Tampere. Open Tue-Sun 18:00-23:00. Groups up to 20. Book by email: book@trattoriasole.example",
     ["date", "time", "number of people"], ["dietary needs", "occasion"]),
    ("N1 meeting", "write to Dana Holt and move our monday 3pm mtg to thurs 10am, i'm stuck at the Lyon office till "
     "wed", "Corvex – team", "Dana Holt, project lead, dana.holt@corvex.example.", [], []),
    ("N2 job open", "ask if this job is still open", "Data Analyst – Corvex",
     "Corvex is hiring a Data Analyst in Helsinki. Apply to jobs@corvex.example.", [], []),
    ("N3 thanks", "thank Prof Weber for writing my reference letter, it helped me get into the master's at Lund",
     "Prof. Anna Weber", "Prof. Anna Weber, Department of Economics, a.weber@uni.example", [], []),
]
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


def context(case):
    cid, asked, title, text, *_ = case
    emails = [w.strip(".,") for w in text.split() if "@" in w]
    return paid.prepare(Context(
        settings=Settings(profile=PROFILE), paid=True, terms_version=paid.TERMS_VERSION,
        page=Page(title=title, url="https://example.org/" + cid.split()[0], text=text, emails=emails),
        messages=[Message(role="user", content=asked)]))


async def one(version, case, run):
    c = context(case)
    proposed = []

    async def need(texts):                      # the real question judge; records what the agent asked it about
        proposed.extend(texts)
        return await proof_judge.needed(c, texts)

    n0, t = len(calls), time.perf_counter()
    try:
        r = await run_agent(c, need=need)
    except Exception as e:                                        # noqa: BLE001
        r = {"kind": "error", "text": type(e).__name__ + ": " + str(e)[:200]}
    row = {"version": version, "case": case[0], "run": run, "kind": r["kind"],
           "proposed": proposed, "asked": [q["text"] for q in r.get("questions", [])],
           "needed": case[4], "arguable": case[5], "notes": r.get("notes", []),
           "body": (r.get("email") or {}).get("body", ""), "text": r.get("text", ""),
           "secs": round(time.perf_counter() - t, 1), "cost": round(sum(calls[n0:]), 5)}
    with open(OUT, "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")
    return row


async def main(version, mode):
    jobs = [one(version, CASES[0], 0)] if mode == "check" else [one(version, c, r) for c in CASES for r in (1, 2)]
    for x in await asyncio.gather(*jobs):
        print(f"{x['case']} run {x['run']}: {x['kind']}  {x['secs']}s ${x['cost']}  needed: {x['needed']}")
        print("  proposed:", x["proposed"])
        print("  asked:   ", x["asked"])
        if x["notes"]:
            print("  notes:   ", " | ".join(x["notes"]))
        if x["body"] or x["text"]:
            print("  ", (x["body"] or x["text"]).replace("\n", " / ")[:300])
    print("cost: $%.4f" % sum(calls))


asyncio.run(main(sys.argv[1], sys.argv[2]))

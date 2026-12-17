"""The subject writer (server/research/subject.py) on the saved step 1 emails (17 Dec 2026).

For every email of the step 1 runs (9-11 Dec) whose inputs are saved: the same request is rebuilt, and the real
subject writer writes a subject from that email's final body. One call per email. Printed and saved next to the
subject the agent wrote itself, with: numbers not in the user's words or the page, and words (4+ letters) found in
neither the inputs nor the body.
Run (from the project folder):
  server\\.venv\\Scripts\\python tests\\history\\subject-writer\\subject_writer_test.py check   (1 email)
  server\\.venv\\Scripts\\python tests\\history\\subject-writer\\subject_writer_test.py full
Output: results.jsonl next to this script."""
import asyncio, glob, json, os, re, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT))
import httpx
from server import llm, paid
from server.models import Context, FileItem, Message, Page, Settings
from server.research.claims import numbers
from server.research.subject import write_subject

EVAL = ROOT / "tests" / "history" / "email-agent-eval"
OUT = HERE / "results.jsonl"
WORD = re.compile(r"[A-Za-zÀ-ÿ]{4,}")
calls = []


async def _on_response(response):
    if "chat/completions" not in str(response.url):
        return
    await response.aread()
    try:
        u = response.json().get("usage") or {}
    except ValueError:
        return
    calls.append({"in": u.get("prompt_tokens", 0), "out": u.get("completion_tokens", 0),
                  "cost": u.get("cost") if isinstance(u.get("cost"), (int, float)) else 0.0})


llm._http = httpx.AsyncClient(timeout=llm.REQUEST_TIMEOUT_S,
                              event_hooks={"request": [llm._drop_placeholder_key], "response": [_on_response]})
SEM = asyncio.Semaphore(6)


def requests():
    reqs = {}
    for name in ["step1_requests.json", "step1_requests_v3.json"]:
        for r in json.load(open(EVAL / name, encoding="utf-8")):
            reqs[r["id"]] = r          # v3 overrides v1 (n7 was reworded)
    return reqs


def emails(reqs):
    """(run, request, the agent's email) for every saved step 1 email with saved inputs, each body once."""
    seen, out = set(), []
    for path in sorted(glob.glob(str(EVAL / "step1*.jsonl"))):
        for line in open(path, encoding="utf-8"):
            d = json.loads(line)
            e = (d.get("out") or {}).get("email") if isinstance(d.get("out"), dict) else None
            if e and d.get("id") in reqs and e["body"] not in seen:
                seen.add(e["body"])
                out.append((os.path.basename(path)[:-6], reqs[d["id"]], e))
    return out


def context(r):
    history = [Message(role=("user", "assistant")[i % 2], content=t) for i, t in enumerate(r.get("history", []))]
    return paid.prepare(Context(settings=Settings(profile=r.get("profile", "My name is Sam Carter.")),
                                page=Page(**r.get("page", {})), files=[FileItem(**f) for f in r.get("files", [])],
                                paid=True, terms_version=paid.TERMS_VERSION,
                                messages=history + [Message(role="user", content=r["request"])]))


async def one(run, r, e):
    async with SEM:
        n0 = len(calls)
        subject, notes = await write_subject(context(r), e["body"])
        page = r.get("page", {})
        src = "\n".join([r["request"], r.get("profile", ""), page.get("title", ""), page.get("text", "")] +
                        [f.get("text", "") for f in r.get("files", [])] + r.get("history", []))
        row = {"run": run, "id": r["id"], "request": r["request"], "old": e["subject"], "new": subject,
               "notes": notes, "numbers_not_in_inputs": sorted(numbers(subject) - numbers(src)),
               "new_words": sorted({w for w in WORD.findall(subject) if w.lower() not in src.lower()
                                    and w.lower() not in e["body"].lower()}),
               "body": e["body"], "calls": calls[n0:]}
        with open(OUT, "a", encoding="utf-8") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
        return row


async def main(mode):
    todo = emails(requests())
    todo = todo[:1] if mode == "check" else todo
    rows = await asyncio.gather(*[one(*t) for t in todo])
    for x in rows:
        flag = (f"  NUMBER: {x['numbers_not_in_inputs']}" if x["numbers_not_in_inputs"] else "") + \
               (f"  NEW WORDS: {', '.join(x['new_words'])}" if x["new_words"] else "") + \
               (f"  NOTES: {x['notes']}" if x["notes"] else "")
        print(f"[{x['run']} {x['id']}] old: {x['old']}\n{' ' * (len(x['run']) + len(x['id']) + 3)} new: {x['new']}{flag}")
    print(len(rows), "emails; calls:", len(calls), " cost: $%.4f" % sum(c["cost"] for c in calls))


asyncio.run(main(sys.argv[1]))

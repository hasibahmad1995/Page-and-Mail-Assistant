"""Free check of the subjects the email agent wrote in earlier tests (no AI calls).
For each saved step 1 email: numbers in the subject that are not in the user's words or the page (the app's own
number rule), and subject words (4+ letters) found in neither the inputs nor the body. Prints every subject."""
import json, re, sys, glob, os, collections
sys.path.insert(0, r"C:\Users\hasib\projects\page and mail assistant")
from server.research.claims import numbers

EVAL = sys.argv[1]
reqs = {}
for name in ["step1_requests.json", "step1_requests_v3.json"]:
    for r in json.load(open(os.path.join(EVAL, name), encoding="utf-8")):
        reqs[r["id"]] = r      # v3 overrides v1 (n7 was reworded)


def inputs(r):
    page = r.get("page", {})
    parts = [r["request"], r.get("profile", "My name is Sam Carter."), page.get("title", ""), page.get("text", ""),
             " ".join(page.get("emails", []))] + [f.get("text", "") for f in r.get("files", [])] + r.get("history", [])
    return "\n".join(parts)


WORD = re.compile(r"[A-Za-zÀ-ÿ]{4,}")
seen, rows = set(), []
for path in sorted(glob.glob(os.path.join(EVAL, "step1*.jsonl"))):
    run = os.path.basename(path)[:-6]
    for line in open(path, encoding="utf-8"):
        d = json.loads(line)
        e = (d.get("out") or {}).get("email") if isinstance(d.get("out"), dict) else None
        if not e or d.get("id") not in reqs:
            continue
        r = reqs[d["id"]]
        src = inputs(r)
        bad_n = sorted(numbers(e["subject"]) - numbers(src))
        new_w = sorted({w for w in WORD.findall(e["subject"]) if w.lower() not in src.lower()
                        and w.lower() not in e["body"].lower()})
        rows.append((run, d["id"], e["subject"], bad_n, new_w, r["request"]))

print(f"{len(rows)} step 1 emails with a subject\n")
for run, i, s, n, w, req in rows:
    flag = ("  NUMBER NOT IN INPUTS: " + str(n) if n else "") + ("  NEW WORDS: " + ", ".join(w) if w else "")
    print(f"[{run} {i}] {s}{flag}")
print("\nsubjects with a number not in the inputs:", sum(1 for r in rows if r[3]))
print("distinct subjects:", len({r[2] for r in rows}))

print("\n--- 99-request test (inputs lost): agent subjects, for style only ---")
c = collections.Counter()
for line in open(os.path.join(EVAL, "agent_test.jsonl"), encoding="utf-8"):
    d = json.loads(line)
    if d["arm"].startswith("agent") and d.get("email"):
        s = d["email"]["subject"]
        c[d["arm"]] += 1
        extra = sorted(numbers(s) - numbers(d["email"]["body"]))
        if d["arm"] == "agent-glm":
            print(f"[{d['id']}] {s}" + (f"  NUMBER NOT IN BODY: {extra}" if extra else ""))
print(c)

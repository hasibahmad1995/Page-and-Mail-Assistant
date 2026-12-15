"""Stage 3, step 6: does the guide help? The same email written twice: without the guide and with it.

Only the rules go into the prompt, never the quotes or page text, so no fact or link from a web page can reach
the email. Facts come only from the request. A missing fact is written as [missing: ...], never invented.
Usage: python step6.py [reference-request]
"""
import json
import time

from agent.config import ROOT
from agent.llm import make_model
from agent.runs import newest_run, slug_from_args

REQUEST = ("Write an email to Professor Anna Lee asking her for a reference letter for my master's application "
           "in data science at the University of Toronto. I took her Machine Learning course in Fall 2025 and got "
           "an A; my final project was a model that predicts bike-share demand. The deadline is 15 January 2027 "
           "and letters are submitted through the university's online portal. My name is Sam Carter.")

WRITER = """You write an email for the user.
Use only the facts in the user's request. Do not add names, dates, numbers, links, phone numbers or
achievements the user did not give. If the email needs a fact the user did not give, write [missing: what].
Reply with the subject on the first line as "Subject: ...", then a blank line, then the email."""

WITH_GUIDE = """
Follow these rules for this kind of email. They come from checked research. They are about how to write,
not facts about the user.
{rules}"""


def rules_text(checked: dict) -> str:
    lines = []
    for section in ("content", "tone"):
        for r in checked["rules"].get(section, []):
            lines.append(f"- ({section}) {r['rule']}")
    return "\n".join(lines)


def write(model, system: str):
    t = time.perf_counter()
    out = model.invoke([{"role": "system", "content": system}, {"role": "user", "content": REQUEST}])
    cost = ((out.response_metadata or {}).get("token_usage") or {}).get("cost") or 0
    return out.content.strip(), cost, time.perf_counter() - t


import sys

slug = slug_from_args()
# optional: a run's date-time, e.g. python step6.py reference-request 20261201-170454 (default: the newest run)
run_path = (ROOT / "data" / "runs" / f"{slug}-{sys.argv[2]}.json") if len(sys.argv) > 2 else newest_run(slug)
checked = json.loads(run_path.with_name(run_path.stem + "-checked.json").read_text(encoding="utf-8"))
rules = rules_text(checked)
model = make_model()

plain, c1, t1 = write(model, WRITER)
guided, c2, t2 = write(model, WRITER + WITH_GUIDE.format(rules=rules))

print("THE REQUEST\n" + REQUEST)
print(f"\nTHE GUIDE: {rules.count(chr(10)) + 1 if rules else 0} rules from {checked.get('kind')}\n{rules}")
print(f"\n=========== A. WITHOUT THE GUIDE ({t1:.0f} s, US${c1:.5f})\n{plain}")
print(f"\n=========== B. WITH THE GUIDE ({t2:.0f} s, US${c2:.5f})\n{guided}")
emails = {"request": REQUEST, "rules": rules, "without_guide": plain, "with_guide": guided}

# C: the email-kind guide plus the shared natural-writing guide, if one has been made
NATURAL = """
Also follow these rules so the email reads as written by a person, not by an AI. They come from checked
research about writing in general.
{rules}"""
try:
    nat_path = newest_run("natural-writing")
    natural = rules_text(json.loads(nat_path.with_name(nat_path.stem + "-checked.json").read_text(encoding="utf-8")))
except (SystemExit, FileNotFoundError):
    natural = ""
if natural:
    both, c3, t3 = write(model, WRITER + WITH_GUIDE.format(rules=rules) + NATURAL.format(rules=natural))
    print(f"\nTHE NATURAL-WRITING GUIDE: {natural.count(chr(10)) + 1} rules\n{natural}")
    print(f"\n=========== C. WITH BOTH GUIDES ({t3:.0f} s, US${c3:.5f})\n{both}")
    emails.update(natural_rules=natural, with_both=both)
else:
    print("\n(no checked natural-writing guide yet, so no email C)")

out = run_path.with_name(run_path.stem + "-emails.json")
out.write_text(json.dumps(emails, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"\nsaved: {out.relative_to(ROOT)}")

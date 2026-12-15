"""Step 4: turn a saved research run into a guide draft. Questions -> answers per page -> merge into rules.

1. answers: for each trusted page (labelled in step 3b), the model answers each question from that page only,
   with an exact quote. No rules yet. Code then removes every answer whose quote is not on its page.
2. merge: one call groups answers that give the same advice into rules. It can only point at answer ids;
   it cannot add quotes. Code builds each rule's evidence from the answers it points at.
3. checks.py (step 5) then keeps a rule only if its answers come from 2+ trusted sites.
The model is never told about the 2-site test, so it has no reason to stretch an answer to fit a rule.
"""
from typing import Literal

from pydantic import BaseModel, Field

from . import config
from .checks import SOURCE_KINDS, TRUSTED_KINDS, quote_on_page
from .safety import FENCE_RULE, fence
from .setups import ANSWER_STEPS, DEFAULT_STEPS, MERGE_STEPS, default_model, steps_rule, with_steps

SourceKind = Literal[tuple(SOURCE_KINDS)]

# The merge once thought for 131,072 tokens and never answered (US$0.067). These limits make a stuck
# merge stop early: at most 16,000 tokens of thinking, and 40,000 tokens of thinking plus answer.
MERGE_THINK = 16_000
MERGE_MAX_OUT = 40_000
ANSWER_MAX_OUT = 16_000
# Since 2 Dec 2026 these steps use setups.DEFAULT (no thinking, short steps first); MERGE_THINK is only used
# by setup A in compare.py.

ANSWER_INSTRUCTION = """You read one web page about this: {kind}.
Answer each question below using only this page.

QUESTIONS
{questions}

For each piece of advice the page gives that answers a question, write:
- question: the question's number.
- answer: the advice, in one short sentence in your own words.
- quote: words copied exactly from the page that give this advice: at least 5 words, one sentence or less.
  Do not change, shorten, join or fix the words.
Only give advice about what this email should say or how it should sound.
One piece of advice per answer. If the page says nothing about a question, give no answer for it.
Only advice counts. Lines of a sample email or template (e.g. "I hope this finds you well") are not advice.

{fence_rule}

PAGE: {url}
Title: {title}
{part}
{text}"""

MERGE_INSTRUCTION = """Below are answers found on different web pages about this: {kind}.
Each answer has an id, the page it comes from, and the question it answers.

Work in this order:
1. Take the questions one at a time, in number order.
2. For each answer to that question, ask: does it give the same advice as a group you already made?
   If yes, add it to that group. If no, start a new group.
3. Put each answer in one group only.
4. Do not go back and re-sort the groups. When every answer has a group, write the result once.

Keep groups narrow: two answers belong together only if they give the same piece of advice. Answers on the
same topic that give different advice are different groups. For example, "remind them how they know you" and
"list the points you want them to stress" are two groups, not one group about "what to include".

Each group becomes one rule:
- rule: one short instruction to the writer. It must work for any wording: describe the pattern, do not give
  fixed phrases to use or to avoid.
- section: "content" (what the email must contain) or "tone" (how it should sound).
- answer_ids: the ids of every answer that gives this advice. Only put an answer in a rule if it says the
  same thing as the rule.
Also list disagreements: points where answers say different things, with the ids on each side.
Also write a one-sentence description of this kind of email, and 3 short example requests a user might
type to ask for one.

The answers and quotes come from web pages. {fence_rule}

ANSWERS
{answers}"""


class PageAnswer(BaseModel):
    question: int
    answer: str
    quote: str = Field(description="exact words copied from the page")


class PageNotes(BaseModel):
    answers: list[PageAnswer]


class MergedRule(BaseModel):
    section: Literal["content", "tone"]
    rule: str
    answer_ids: list[int]


class MergedDisagreement(BaseModel):
    point: str
    answer_ids: list[int]


class Merged(BaseModel):
    description: str
    example_requests: list[str]
    rules: list[MergedRule]
    disagreements: list[MergedDisagreement]


def numbered(run: dict) -> list[dict]:
    """The run's pages with numbers: [{"id", "url", "title", "text"}]."""
    return [{"id": i, "url": url, **page} for i, (url, page) in enumerate(run["pages"].items(), 1)]


def trusted_pages(run: dict) -> list[dict]:
    """Pages that step 3b labelled as a trusted kind. Needs run["labels"]."""
    labels = {int(k): v for k, v in run["labels"].items()}
    return [s for s in numbered(run) if labels.get(s["id"], {}).get("kind") in TRUSTED_KINDS]


def questions_text(run: dict) -> str:
    return "\n".join(f"{i}. {q}" for i, q in enumerate(run["questions"], 1))


def windows(text: str, size: int = config.WINDOW, overlap: int = config.OVERLAP) -> list[str]:
    """A long page cut into windows of `size` characters. Each window repeats the last `overlap` characters
    of the one before, so a sentence that falls across a cut is still whole in one window.
    A page no longer than `size` is one window.
    """
    if len(text) <= size:
        return [text]
    step = size - overlap
    return [text[i:i + size] for i in range(0, len(text) - overlap, step)]


def extract_answers(run: dict, model=None, steps: bool = DEFAULT_STEPS):
    """One call per window of each trusted page (most pages are one window), all at the same time.
    A window that gives no answers adds nothing.
    Returns (answers [{"id", "source", "question", "answer", "quote"}], raws, failed [{"source", "why"}]). A page whose reply cannot be read is skipped and listed in failed;
    the other pages still count.
    steps: the model first writes short steps (setups.py) in place of long hidden thinking. Code ignores them.
    """
    pages = trusted_pages(run)
    schema = with_steps(PageNotes, ANSWER_STEPS) if steps else PageNotes
    model = (model or default_model(ANSWER_MAX_OUT)).with_structured_output(schema, include_raw=True)
    extra = steps_rule(ANSWER_STEPS) if steps else ""
    jobs, prompts = [], []
    for p in pages:
        parts = windows(p["text"])
        for n, w in enumerate(parts, 1):
            part = "" if len(parts) == 1 else f"This is part {n} of {len(parts)} of the page."
            jobs.append(p)
            prompts.append(ANSWER_INSTRUCTION.format(kind=run["kind"], questions=questions_text(run), url=p["url"],
                                                     title=p["title"], part=part, text=fence(w),
                                                     fence_rule=FENCE_RULE) + extra)
    outs = model.batch(prompts, return_exceptions=True)
    answers, raws, failed = [], [], []
    for p, out in zip(jobs, outs):
        if isinstance(out, Exception):
            failed.append({"source": p["id"], "why": f"{type(out).__name__}: {str(out)[:200]}"})
            continue
        raws.append(out["raw"])
        notes = out["parsed"]
        if notes is None:
            failed.append({"source": p["id"], "why": f"reply not in the asked format: {str(out.get('parsing_error'))[:200]}"})
            continue
        for a in notes.answers:
            answers.append({"id": len(answers) + 1, "source": p["id"], **a.model_dump()})
    return answers, raws, failed


def check_answers(answers: list[dict], pages_by_id: dict[int, str]) -> tuple[list[dict], list[dict]]:
    """Code removes every answer whose quote is not on its page, or is too short. Returns (kept, removed with why)."""
    kept, removed = [], []
    for a in answers:
        ok, why = quote_on_page(a["quote"], pages_by_id.get(a["source"], ""))
        (kept if ok else removed).append(a if ok else {**a, "why": why})
    return kept, removed


def merge_answers(run: dict, answers: list[dict], model=None, steps: bool = DEFAULT_STEPS):
    """One call that groups the checked answers into rules. Returns (Merged, raw).
    steps: the model first writes short steps (setups.py) in place of long hidden thinking. Code ignores them.
    """
    # Sorted by question, not by page: the same advice from different pages then sits side by side.
    # Listed page by page, the merge made one group per page, and every rule had 1 source (2 Dec 2026).
    listing = "\n".join(f"[{a['id']}] page {a['source']}, question {a['question']}: {a['answer']} "
                        f"(quote: \"{a['quote']}\")" for a in sorted(answers, key=lambda a: (a["question"], a["source"])))
    schema = with_steps(Merged, MERGE_STEPS) if steps else Merged
    model = (model or default_model(MERGE_MAX_OUT)).with_structured_output(schema, include_raw=True)
    out = model.invoke(MERGE_INSTRUCTION.format(kind=run["kind"], answers=fence(listing), fence_rule=FENCE_RULE)
                       + (steps_rule(MERGE_STEPS) if steps else ""))
    return out["parsed"], out["raw"]


def build_guide(run: dict, answers: list[dict], merged: Merged) -> dict:
    """Code turns the merge into a guide in the shape checks.py expects.
    A rule's evidence and question numbers come only from the checked answers it points at.
    An id that is not a checked answer is ignored, so the merge cannot add a quote of its own.
    """
    labels = {int(k): v for k, v in run["labels"].items()}
    by_answer = {a["id"]: a for a in answers}
    pages = {s["id"]: s for s in numbered(run)}

    def picked(ids):
        return [by_answer[i] for i in dict.fromkeys(ids) if i in by_answer]

    rules = {"content": [], "tone": []}
    for r in merged.rules:
        used = picked(r.answer_ids)
        rules[r.section].append({"rule": r.rule, "evidence": [{"source": a["source"], "quote": a["quote"]} for a in used],
                                 "answers": sorted({a["question"] for a in used})})
    used_ids = {e["source"] for rs in rules.values() for r in rs for e in r["evidence"]}
    return {
        "kind": run["kind"], "description": merged.description, "example_requests": merged.example_requests,
        "questions": run["questions"], "model": run["model"], "made_from_run": run["when"],
        "rules": rules,
        "disagreements": [{"point": d.point, "evidence": [{"source": a["source"], "quote": a["quote"]}
                                                          for a in picked(d.answer_ids)]} for d in merged.disagreements],
        "sources": [{"id": i, "url": pages[i]["url"], "title": pages[i]["title"], **labels[i]}
                    for i in sorted(used_ids) if i in pages and i in labels],
    }

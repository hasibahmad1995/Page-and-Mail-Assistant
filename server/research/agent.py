"""Web research for one kind of email, or for natural writing (used by the paid writer). It uses the model in the user's Settings.

  1. questions: one call writes the questions this kind of email needs answered.
  2. search:    the model searches the web in a loop (up to MAX_SEARCHES searches) and decides what to search
                next. Our code runs each search with the security checks in safety.py, fetch.py and search.py.
  3. advice:    one call per page, all at the same time: the advice the page gives for each question.
  4. merge:     one call per question, all at the same time: it groups the same advice from different pages
                into one item. It points at the pieces' numbers, and code adds the source addresses, so the
                model cannot invent a source.
  5. duplicates: one call reads all the items and names the numbers that give the same advice (the merge runs
                per question, so the same tip can come out under 2 questions). Code joins each group into one
                item with the sources of all. If this call fails, the items stay as they are.
One merge call for everything took over 7 minutes on 224 pieces and then stopped (2 Dec 2026, DeepSeek with
thinking on), so each page now gives at most PER_PAGE pieces per question, and each question is merged apart.

Guardrails here are for security only (2 Dec 2026): https only, public addresses, Google Safe Browsing,
robots.txt, the 2 MB limit, and page text fenced off as data. The writer only gets the merged advice, never
page text. Reliability checks (trusted kinds of site, quotes found on the page, 2+ sources with different
content) are future work: they are in research/agent/checks.py.
"""
import logging
import time
from typing import Literal

from langchain.agents import create_agent
from langchain.agents.middleware import ToolCallLimitMiddleware
from pydantic import BaseModel, Field

from . import config
from .safety import FENCE_RULE, fence
from .tools import make_search_tool

log = logging.getLogger("research")

MAX_QUESTIONS = 4
MAX_SEARCHES = 6
PER_PAGE = 2            # pieces of advice kept per page and question
PER_QUESTION = 3        # merged items kept per question, so at most MAX_QUESTIONS * PER_QUESTION in all


class ResearchFailed(Exception):
    """Research could not finish. The message says why, in plain words."""


QUESTIONS_INSTRUCTION = """Someone needs to write an email of this kind: {kind}.
Before searching the web, list the questions whose answers decide how this email should be written:
what it must contain, and how it should sound.
Ask only about the email itself: what it says and how it sounds. Do not ask about what to do before or
after sending it.
Write at most {max} questions. Each question must be answerable by searching the web.
Do not ask for example emails."""

NATURAL_KIND = "natural writing: what makes writing read as written by a person, not by an AI"

NATURAL_QUESTIONS_INSTRUCTION = """Someone wants their emails to read as written by a person, not by an AI.
Before searching the web, list the questions whose answers show what makes writing read as human, and what
gives AI-written text away: word choice, sentence patterns, structure, and tone.
The answers must apply to any email, not to one kind of email.
Write at most {max} questions. Each question must be answerable by searching the web."""

SEARCH_INSTRUCTION = """You research this topic: {kind}.

Answer these questions by searching the web:
{questions}

Search for one question at a time. You can search at most {max} times in total.

{fence_rule}

When you are done, reply with one short line saying which questions you found answers for."""

ADVICE_INSTRUCTION = """You read one web page about this: {kind}.
Answer each question below using only this page.

QUESTIONS
{questions}

For each piece of advice the page gives that answers a question, write:
- question: the question's number.
- advice: the advice, in one short sentence in your own words.
Only give advice about what the email should say or how it should sound.
One piece of advice per answer, and at most {per_page} answers per question: the most useful ones.
If the page says nothing about a question, give no answer for it.
Lines of a sample email or template are not advice.

{fence_rule}

PAGE: {url}
Title: {title}
{text}"""

MERGE_INSTRUCTION = """Below is advice found on different web pages about this: {kind}.
All of it answers this question: {question}
Each piece has a number and the page it comes from.

Group the pieces that give the same advice. Two pieces belong together only if they give the same advice;
pieces on the same topic that give different advice are different groups.
Each group becomes one item:
- text: one short instruction to the writer. It must work for any wording: describe the pattern, do not give
  fixed phrases to use or to avoid.
- section: "content" (what the email must contain) or "tone" (how it should sound).
- ids: the numbers of every piece that gives this advice.
Give at most {max} items: the advice most pages agree on, first.

The advice comes from web pages. {fence_rule}

ADVICE
{advice}"""

DUPLICATES_INSTRUCTION = """Below are numbered tips for writing this: {kind}.
Some tips may give the same advice in different words. Two tips are the same only if a writer who follows one
already follows the other. Tips on the same topic that ask for different things are not the same.

Give every group of 2 or more tips that are the same, as their numbers. Give no group for a tip that has no
duplicate. If no tips are the same, give no groups.

The tips come from web pages. {fence_rule}

TIPS
{tips}"""


class Questions(BaseModel):
    questions: list[str] = Field(description=f"at most {MAX_QUESTIONS} questions")


class PageAnswer(BaseModel):
    question: int
    advice: str


class PageAdvice(BaseModel):
    answers: list[PageAnswer]


class Item(BaseModel):
    section: Literal["content", "tone"]
    text: str
    ids: list[int]


class Merged(BaseModel):
    items: list[Item]


class Same(BaseModel):
    numbers: list[int] = Field(description="the numbers of 2 or more tips that give the same advice")


class Duplicates(BaseModel):
    groups: list[Same]


def numbered(items: list[str]) -> str:
    return "\n".join(f"{i}. {q}" for i, q in enumerate(items, 1))


async def plan_questions(model, kind: str, natural: bool = False) -> list[str]:
    instruction = NATURAL_QUESTIONS_INSTRUCTION if natural else QUESTIONS_INSTRUCTION
    out = await model.with_structured_output(Questions).ainvoke(instruction.format(kind=kind, max=MAX_QUESTIONS))
    questions = [q for q in out.questions if q.strip()][:MAX_QUESTIONS]
    if not questions:
        raise ResearchFailed("the model wrote no research questions")
    return questions


async def search_pages(model, kind: str, questions: list[str], searcher=None) -> dict[str, dict]:
    """The search loop. Returns the pages it found: {url: {"title", "text"}}."""
    tool, pages = make_search_tool(searcher)
    agent = create_agent(model, tools=[tool],
                         system_prompt=SEARCH_INSTRUCTION.format(kind=kind, questions=numbered(questions),
                                                                 max=MAX_SEARCHES, fence_rule=FENCE_RULE),
                         middleware=[ToolCallLimitMiddleware(tool_name="search", run_limit=MAX_SEARCHES)])
    await agent.ainvoke({"messages": [{"role": "user", "content": f"Research this: {kind}"}]})
    return pages


async def page_advice(model, kind: str, questions: list[str], pages: dict[str, dict]) -> list[dict]:
    """One call per page, all at the same time. A page whose reply cannot be read adds nothing.
    Returns [{"id", "url", "question", "advice"}]."""
    urls = list(pages)
    prompts = [ADVICE_INSTRUCTION.format(kind=kind, questions=numbered(questions), url=u, title=pages[u]["title"],
                                         text=fence(pages[u]["text"][:config.READ]), per_page=PER_PAGE,
                                         fence_rule=FENCE_RULE)
               for u in urls]
    outs = await model.with_structured_output(PageAdvice).abatch(prompts, return_exceptions=True)
    found = []
    for url, out in zip(urls, outs):
        if not isinstance(out, PageAdvice):
            continue
        kept = {}
        for a in out.answers:
            if a.advice.strip() and 1 <= a.question <= len(questions) and kept.get(a.question, 0) < PER_PAGE:
                kept[a.question] = kept.get(a.question, 0) + 1
                found.append({"id": len(found) + 1, "url": url, "question": a.question, "advice": a.advice})
    return found


async def merge_advice(model, kind: str, questions: list[str], found: list[dict],
                       pages: dict[str, dict]) -> tuple[list[dict], list[dict]]:
    """One call per question, all at the same time. A question whose reply cannot be read adds nothing.
    Returns (advice [{"section", "text", "sources": [url]}], sources [{"url", "title"}] of the pages used).
    A number the model gives that is not a piece of that question is ignored."""
    asked = sorted({a["question"] for a in found})
    prompts = []
    for q in asked:
        listing = "\n".join(f"[{a['id']}] page {a['url']}: {a['advice']}" for a in found if a["question"] == q)
        prompts.append(MERGE_INSTRUCTION.format(kind=kind, question=questions[q - 1], advice=fence(listing),
                                                max=PER_QUESTION, fence_rule=FENCE_RULE))
    outs = await model.with_structured_output(Merged).abatch(prompts, return_exceptions=True)
    advice = []
    for q, out in zip(asked, outs):
        if not isinstance(out, Merged):
            continue
        by_id = {a["id"]: a for a in found if a["question"] == q}
        for item in out.items[:PER_QUESTION]:
            urls = list(dict.fromkeys(by_id[i]["url"] for i in item.ids if i in by_id))
            if urls and item.text.strip():
                advice.append({"section": item.section, "text": item.text.strip(), "sources": urls})
    used = list(dict.fromkeys(u for a in advice for u in a["sources"]))
    return advice, [{"url": u, "title": pages[u]["title"]} for u in used]


async def remove_duplicates(model, kind: str, advice: list[dict]) -> list[dict]:
    """Joins the items that give the same advice. The model only names numbers; code does the joining: the kept
    text is the one with the most sources (the first one on a tie), it gets the sources of the whole group, and it
    takes the place of the group's first item. A number that is not an item, or is already in a group, is ignored.
    If the call fails, nothing changes."""
    if len(advice) < 2:
        return advice
    tips = "\n".join(f"{n}. [{a['section']}] {a['text']}" for n, a in enumerate(advice, 1))
    try:
        out = await model.with_structured_output(Duplicates).ainvoke(
            DUPLICATES_INSTRUCTION.format(kind=kind, tips=fence(tips), fence_rule=FENCE_RULE))
        groups = out.groups
    except Exception as e:                                           # noqa: BLE001  the items stay as they are
        log.warning("research %r: duplicate check failed: %s", kind, type(e).__name__)
        return advice
    joined, taken = {}, set()          # joined: {the group's first item: the group's items, in order}
    for g in groups:
        idx = sorted(i for i in {n - 1 for n in g.numbers} if 0 <= i < len(advice) and i not in taken)
        if len(idx) >= 2:
            taken.update(idx)
            joined[idx[0]] = idx
    result = []
    for i, a in enumerate(advice):
        if i in joined:
            keep = max(joined[i], key=lambda j: (len(advice[j]["sources"]), -j))
            urls = [u for j in joined[i] for u in advice[j]["sources"]]
            result.append({**advice[keep], "sources": list(dict.fromkeys(urls))})
        elif i not in taken:
            result.append(a)
    return result


async def research(model, kind: str, natural: bool = False, searcher=None) -> tuple[list[dict], list[dict]]:
    """All five steps. Returns (advice, sources). Raises ResearchFailed when nothing usable was found."""
    clock = time.perf_counter()

    def took(step, what):
        nonlocal clock
        now = time.perf_counter()
        log.info("research %r: %s took %.0f s (%s)", kind, step, now - clock, what)
        clock = now

    questions = await plan_questions(model, kind, natural)
    took("questions", f"{len(questions)} questions")
    pages = await search_pages(model, kind, questions, searcher)
    took("search", f"{len(pages)} pages")
    if not pages:
        raise ResearchFailed("the search found no pages that passed the safety checks")
    found = await page_advice(model, kind, questions, pages)
    took("advice per page", f"{len(found)} pieces")
    if not found:
        raise ResearchFailed("the pages found gave no advice")
    advice, sources = await merge_advice(model, kind, questions, found, pages)
    took("merge", f"{len(advice)} items")
    if not advice:
        raise ResearchFailed("the advice could not be put together")
    before = len(advice)
    advice = await remove_duplicates(model, kind, advice)
    took("duplicates", f"{before} -> {len(advice)} items")
    return advice, sources

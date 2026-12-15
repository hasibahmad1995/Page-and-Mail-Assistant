"""Step 3b: label every page's kind of source, in a separate AI call, before any rule is written.

This call only labels. It does not write rules, so it has no reason to label a page generously.
For each page the model also gives proofs: who wrote it and why they know (quotes), and why the page
exists. Our code then checks the proofs (checks.prove_label). A trusted label without proof becomes untrusted.
"""
from typing import Literal

from pydantic import BaseModel, Field

from .checks import PURPOSES, SOURCE_KINDS, agree, prove_label
from .fullpage import pick_about_author
from .setups import DEFAULT_STEPS, LABEL_STEPS, default_model, steps_rule, with_steps
from .guide import SourceKind, numbered
from .safety import FENCE_RULE, fence

HEAD = 3000         # characters from the start of each page the labeller sees
TAIL = 1500         # and from the end, where author details often are

INSTRUCTION = """Label what kind of source each web page below is. Pick exactly one kind from this list:

- university or school office: a page by a university or school, e.g. its career centre, advising office,
  writing centre, or official blog.
- professional body or government: an official organisation or government page.
- journal or research paper: a published article or paper.
- expert writing from own experience: a named person with real expertise writing from their own experience,
  e.g. a professor's blog.
- established career or writing guide: a well-known advice site with named authors and real editorial work.
- content farm: a page made to rank in search results rather than to inform: many near-identical templates,
  generic advice, no real expertise.
- AI-written page: generic, formulaic text with no named expert, often marketing an AI tool.
- forum or Q&A site: questions and answers by anyone, e.g. Quora or Reddit.
- social media post: a post on LinkedIn, X, Facebook or similar.
- product marketing: a page whose main aim is to sell a product.
- other: none of the above.

For each page you get its title, its author tag and site name (written in the page's code), the parts of the
full page that are about who wrote it, and the start and end of the page.

For each page, also give:
- who: words copied exactly from the page, its title, its author tag or its site name that name the person or
  organisation that wrote it.
  Give a person's name if the page names its author. Give a name, never a web address.
  Leave empty if no one is named.
- expertise: words copied exactly from the page or its title that show this person or organisation works in
  this area, e.g. a job title or the name of an office. Leave empty if nothing shows it.
- purpose: why the page exists, from this list: {purposes}.
- why: your reason for the kind, in one sentence.
Copy words exactly. Do not fix, join or shorten them. Never invent a name.

{fence_rule}

PAGES
{pages}"""


class PageLabel(BaseModel):
    id: int
    kind: SourceKind
    who: str = Field(description="exact words naming the author or organisation, or empty")
    expertise: str = Field(description="exact words showing they work in this area, or empty")
    purpose: Literal[tuple(PURPOSES)]
    why: str


class Labels(BaseModel):
    labels: list[PageLabel]


def shown(text: str) -> str:
    """The part of a page the labeller sees: the start, and the end if the page is long."""
    if len(text) <= HEAD + TAIL:
        return text
    return f"{text[:HEAD]}\n[... middle of the page left out ...]\n{text[-TAIL:]}"


RUNS = 3           # labelling runs; a page is trusted only if all of them agree
THINK = 8_000      # thinking limit per run, used only by setup A in compare.py (the default has no thinking)
MAX_OUT = 16_000   # thinking plus answer: a stuck run stops here instead of at the model's 131,072


class AllRunsFailed(RuntimeError):
    pass


def page_block(s: dict, about: list[str]) -> str:
    """What the labeller sees of one page. Everything from the page, its code included, is inside the fence."""
    body = (f"Author tag: {s.get('author') or '-'}\nSite name: {s.get('site_name') or '-'}\n"
            f"Parts of the full page about who wrote it:\n" + "\n[...]\n".join(about) +
            f"\n\nStart and end of the page:\n{shown(s['text'])}")
    return f"=== Page {s['id']}: {s['url']}\nTitle: {s['title']}\n{fence(body)}"


def proof_text(s: dict) -> str:
    """Where the who and expertise quotes may come from: Tavily's text, the full page, the author tag, the site name."""
    return "\n".join([s["text"], s.get("full_text", ""), s.get("author", ""), s.get("site_name", "")])


def label_sources(run: dict, model=None, runs: int = RUNS, embedder=None, about: dict | None = None,
                  steps: bool = DEFAULT_STEPS):
    """Labels every page `runs` times, at the same time, and combines them with checks.agree.
    Returns ({page number: label}, [the raw AI message of each run that worked, for the cost],
    [why each failed run failed]). Each label has kind, who, expertise, purpose, why, trust_why (our code's
    proof check) and runs (the kind each run gave).
    A run that fails (e.g. it hits MAX_OUT) is left out, and the vote uses the runs that worked.
    Raises AllRunsFailed when no run worked.
    about: {page number: [parts about the author]} from fullpage.pick_about_author; made here when not given.
    steps: the model first writes short steps (setups.py) in place of long hidden thinking. Code ignores them.
    """
    sources = numbered(run)
    if about is None:
        about, _ = pick_about_author({s["id"]: s.get("full_text") or s["text"] for s in sources}, embedder)
    listing = "\n\n".join(page_block(s, about.get(s["id"], [])) for s in sources)
    schema = with_steps(Labels, LABEL_STEPS) if steps else Labels
    model = (model or default_model(MAX_OUT)).with_structured_output(schema, include_raw=True)
    prompt = INSTRUCTION.format(purposes=", ".join(f'"{p}"' for p in PURPOSES), pages=listing,
                                fence_rule=FENCE_RULE) + (steps_rule(LABEL_STEPS) if steps else "")
    results = model.batch([prompt] * runs, return_exceptions=True)
    failed = [f"{type(r).__name__}: {str(r)[:200]}" for r in results if isinstance(r, Exception)]
    outs = [r for r in results if not isinstance(r, Exception) and r.get("parsed") is not None]
    failed += ["the reply could not be read"] * (len(results) - len(failed) - len(outs))
    if not outs:
        raise AllRunsFailed(f"all {runs} labelling runs failed; first: {failed[0]}")
    by_id = {s["id"]: s for s in sources}
    each = []
    for out in outs:
        labels = {}
        for x in out["parsed"].labels:
            if x.id in by_id and x.kind in SOURCE_KINDS:
                s = by_id[x.id]
                labels[x.id] = prove_label(x.model_dump(exclude={"id"}), s["url"], s["title"], proof_text(s))
        each.append(labels)
    return agree(each), [out["raw"] for out in outs], failed

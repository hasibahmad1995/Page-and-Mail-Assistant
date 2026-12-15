"""The research agent, in two parts.

1. Questions: one AI call writes the questions this kind of email needs answered (plan first).
2. Research: the model searches the web for those questions in a loop, up to MAX_SEARCHES searches.

The user never writes these instructions. Our code fills in the kind of email.

There are two kinds of run:
- an email kind (e.g. "asking a professor for a reference letter"): what this email says and how it sounds.
- NATURAL: what makes any writing read as written by a person, not by an AI. Researched once, used for
  every email kind.
"""
from langchain.agents import create_agent
from langchain.agents.middleware import ToolCallLimitMiddleware
from pydantic import BaseModel, Field

from .llm import make_model
from .safety import FENCE_RULE

MAX_QUESTIONS = 4
MAX_SEARCHES = 6

QUESTIONS_INSTRUCTION = """Someone needs to write a natural email of this kind: {kind}.
Before searching the web, list the questions whose answers decide how this email should be written:
what it must contain, and how it should sound to read as natural, written by a person.
Ask only about the email itself: what it says and how it sounds. Do not ask about what to do before or
after sending it.
Write at most {max} questions. Each question must be answerable by searching the web.
Do not ask for example emails.
Do not ask about sounding like an AI; that is researched once for all kinds of email."""

SOURCES_GUIDANCE = """Prefer these sources: university career offices and writing centres, professional bodies,
and well-known career or writing guides. Avoid content farms (pages made to rank in search, not to inform),
forums, and pages that look written by an AI. Prefer the original source over a page that repeats it."""

RESEARCH_INSTRUCTION = """You research how people write a natural email of this kind: {kind}.

Answer these questions by searching the web:
{questions}

Search for one question at a time. You can search at most {max} times in total. After reading the pages,
you may add one or two questions about something important the pages raised, if searches are left.

{sources}

{fence_rule}

When you are done, reply with a short summary. For each question: the answer, and the addresses of the pages
that say it.
For each page you used, say what kind of site it is (for example "university career office",
"career advice site", "forum", "AI-written blog") and why you think so."""


NATURAL = "natural writing: what makes writing read as written by a person, not by an AI"

NATURAL_QUESTIONS_INSTRUCTION = """Someone wants their emails to read as written by a person, not by an AI.
Before searching the web, list the questions whose answers show what makes writing read as human, and what
gives AI-written text away: word choice, sentence patterns, structure, and tone.
The answers must apply to any email, not to one kind of email.
Write at most {max} questions. Each question must be answerable by searching the web."""

NATURAL_SOURCES = """Prefer these sources: research papers that compare human and AI-written text, university
writing centres, style guides, and Wikipedia's guide to signs of AI writing. Avoid pages by companies that sell
AI writing or AI detection tools: they have a reason to exaggerate. Avoid content farms (pages made to rank in
search, not to inform). Prefer the original source over a page that repeats it."""

NATURAL_RESEARCH_INSTRUCTION = """You research this topic: {kind}.

Answer these questions by searching the web:
{questions}

Search for one question at a time. You can search at most {max} times in total. After reading the pages,
you may add one or two questions about something important the pages raised, if searches are left.

{sources}

{fence_rule}

When you are done, reply with a short summary. For each question: the answer, and the addresses of the pages
that say it. For each page you used, say what kind of site it is and why you think so."""


class Questions(BaseModel):
    questions: list[str] = Field(description=f"at most {MAX_QUESTIONS} questions")


def plan_questions(kind: str, model=None) -> tuple[list[str], object]:
    """Returns the questions and the raw AI message (for the cost).
    Example emails are not collected (future work: they repeated one site and are not checked for tone).
    """
    model = (model or make_model()).with_structured_output(Questions, include_raw=True)
    instruction = NATURAL_QUESTIONS_INSTRUCTION if kind == NATURAL else QUESTIONS_INSTRUCTION
    out = model.invoke(instruction.format(kind=kind, max=MAX_QUESTIONS))
    return out["parsed"].questions[:MAX_QUESTIONS], out["raw"]


def make_research_agent(kind: str, questions: list[str], search_tool, model=None):
    listed = "\n".join(f"{i}. {q}" for i, q in enumerate(questions, 1))
    return create_agent(
        model or make_model(),
        tools=[search_tool],
        system_prompt=(NATURAL_RESEARCH_INSTRUCTION if kind == NATURAL else RESEARCH_INSTRUCTION).format(
            kind=kind, questions=listed, max=MAX_SEARCHES,
            sources=NATURAL_SOURCES if kind == NATURAL else SOURCES_GUIDANCE, fence_rule=FENCE_RULE),
        middleware=[ToolCallLimitMiddleware(tool_name="search", run_limit=MAX_SEARCHES)],
    )

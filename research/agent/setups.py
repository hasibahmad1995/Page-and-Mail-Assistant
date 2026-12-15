"""Setups for the latency test (compare.py): which model, how much thinking, and whether it writes short steps.

A model's time is about the number of tokens it writes divided by its writing speed. Hidden thinking can run to
thousands of tokens. "Steps" replaces it with a few short lines the model writes before its answer, in an order
we set, so it still works step by step but cannot think for long. Code never reads the steps.

Allowed thinking levels (OpenRouter's model list, 2 Dec 2026): deepseek-v4.1-flash: max, high, low, none.
glm-4.7-flash: thinking can be switched off with {"enabled": False}. glm-5.3-flash cannot switch it off.
"""
from pydantic import Field, create_model

from .llm import MODEL, make_model

SETUPS = {
    "A": {"model": MODEL, "reasoning": None, "steps": False,
          "about": "DeepSeek, thinking on with today's limits"},
    "B": {"model": MODEL, "reasoning": {"effort": "low"}, "steps": False,
          "about": "DeepSeek, low thinking"},
    "C": {"model": MODEL, "reasoning": {"effort": "none"}, "steps": True,
          "about": "DeepSeek, no thinking, short steps"},
    "D": {"model": "z-ai/glm-4.7-flash", "reasoning": {"enabled": False}, "steps": True,
          "about": "GLM 4.7 Flash, no thinking, short steps"},
}

# The setup the label, answer and merge steps use. Chosen 2 Dec 2026 from compare.py on run 20261202-030955:
# A 411 s / US$0.143 / 19 rules; B 185 s / US$0.072 / 11; C 16 s / US$0.019 / 6; D 90 s / US$0.015 / 6.
# C had the best sources (3 university pages, no selling pages) but broader rules. One run each.
DEFAULT = "C"
DEFAULT_STEPS = SETUPS[DEFAULT]["steps"]


def default_model(max_out: int):
    s = SETUPS[DEFAULT]
    return make_model(model=s["model"], reasoning=s["reasoning"], max_out=max_out)


# What the steps field holds, for each stage. Short and in a fixed order.
LABEL_STEPS = ("Before the labels: for each page, one line of at most 25 words: who wrote it, their job, "
               "whether the page sells something, then the kind.")
ANSWER_STEPS = ("Before the answers: at most 5 short lines: for each question, whether this page answers it "
                "and in which part.")
MERGE_STEPS = ("Before the rules: one short line per question: the groups of answers you will make and their ids.")


def with_steps(schema, description: str):
    """The same reply format with a "steps" field first, so the model writes its steps before its answer."""
    fields = {"steps": (str, Field(description=description))}
    fields.update({name: (f.annotation, f) for name, f in schema.model_fields.items()})
    return create_model(schema.__name__, **fields)


def steps_rule(description: str) -> str:
    return f"\nFirst fill \"steps\". {description} Keep them short. Then give your answer.\n"

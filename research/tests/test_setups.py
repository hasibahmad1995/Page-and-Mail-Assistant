"""The latency test: each setup picks a model, a thinking level, and whether the model writes short steps first."""
from agent.guide import PageNotes, extract_answers
from agent.labels import Labels, PageLabel, label_sources
from agent.llm import make_model
from agent.setups import SETUPS, with_steps


def test_the_chosen_model_and_thinking_level_are_sent_to_openrouter():
    m = make_model(model="z-ai/glm-4.7-flash", reasoning={"enabled": False}, max_out=16_000)
    assert m.model_name == "z-ai/glm-4.7-flash"
    assert m.extra_body["reasoning"] == {"enabled": False}
    assert m.max_tokens == 16_000
    low = make_model(reasoning={"effort": "low"})
    assert low.extra_body["reasoning"] == {"effort": "low"}


def test_the_four_setups():
    assert SETUPS["A"]["reasoning"] is None and not SETUPS["A"]["steps"]          # today's setup
    assert SETUPS["B"]["reasoning"] == {"effort": "low"}
    assert SETUPS["C"]["reasoning"] == {"effort": "none"} and SETUPS["C"]["steps"]
    assert SETUPS["D"]["model"] == "z-ai/glm-4.7-flash" and SETUPS["D"]["steps"]


def test_setup_c_is_the_default_for_labels_answers_and_merge():
    from agent.setups import DEFAULT, DEFAULT_STEPS, default_model
    assert DEFAULT == "C" and DEFAULT_STEPS is True
    m = default_model(16_000)
    assert m.extra_body["reasoning"] == {"effort": "none"} and m.max_tokens == 16_000
    # the steps field is asked for when a step is called without saying otherwise
    label = PageLabel(id=1, kind="forum or Q&A site", who="", expertise="", purpose="to help the reader", why="x")
    model = StepsModel({"steps": "s", "labels": [label]})
    label_sources(RUN, model=model)
    assert "steps" in model.schema.model_fields
    model = StepsModel({"steps": "s", "answers": []})
    extract_answers(RUN, model=model)
    assert "steps" in model.schema.model_fields


def test_the_merge_is_told_to_keep_different_advice_in_different_rules():
    from agent.guide import MERGE_INSTRUCTION
    assert "Keep groups narrow" in MERGE_INSTRUCTION
    assert "different advice are different groups" in MERGE_INSTRUCTION


def test_the_steps_field_comes_before_the_answer_fields():
    schema = with_steps(Labels, "short steps")
    assert list(schema.model_fields) == ["steps", "labels"]
    assert list(schema.model_json_schema()["properties"]) == ["steps", "labels"]
    assert list(with_steps(PageNotes, "x").model_fields)[0] == "steps"


# --- code never uses the steps text ---

class StepsModel:
    """Replies in the asked format, with steps text that looks like a quote and a label."""

    def __init__(self, reply):
        self.reply, self.schema = reply, None

    def with_structured_output(self, schema, include_raw):
        self.schema = schema
        return self

    def batch(self, prompts, return_exceptions=False):
        return [{"parsed": self.schema(**self.reply), "raw": "raw"} for _ in prompts]


RUN = {"kind": "a reference request", "questions": ["What should it say?"],
       "pages": {"https://advice.example/tips": {"title": "Tips", "text": "Ask at least three weeks before the deadline."}},
       "labels": {"1": {"kind": "university or school office"}}}


def test_steps_text_never_becomes_a_label():
    label = PageLabel(id=1, kind="forum or Q&A site", who="", expertise="", purpose="to help the reader", why="x")
    model = StepsModel({"steps": "page 1: university or school office, trusted", "labels": [label]})
    labels, _, _ = label_sources(RUN, model=model, steps=True)
    assert labels[1]["kind"] == "forum or Q&A site" and "steps" not in labels[1]
    assert "steps" in model.schema.model_fields


def test_steps_text_never_becomes_an_answer_or_a_quote():
    model = StepsModel({"steps": 'question 1: "Ask at least three weeks before the deadline."',
                        "answers": []})
    answers, _, _ = extract_answers(RUN, model=model, steps=True)
    assert answers == []


def test_the_merge_sees_answers_sorted_by_question_not_by_page():
    from agent.guide import Merged, merge_answers

    class SeeModel:
        def with_structured_output(self, schema, include_raw):
            return self

        def invoke(self, prompt):
            self.prompt = prompt
            return {"parsed": Merged(description="d", example_requests=[], rules=[], disagreements=[]), "raw": "r"}

    answers = [{"id": 1, "source": 1, "question": 2, "answer": "x", "quote": "q"},
               {"id": 2, "source": 1, "question": 1, "answer": "x", "quote": "q"},
               {"id": 3, "source": 2, "question": 2, "answer": "x", "quote": "q"},
               {"id": 4, "source": 2, "question": 1, "answer": "x", "quote": "q"}]
    model = SeeModel()
    merge_answers(RUN, answers, model=model)
    order = [int(line[1:line.index("]")]) for line in model.prompt.splitlines() if line.startswith("[")]
    assert order == [2, 4, 1, 3]          # question 1 from pages 1 and 2, then question 2 from pages 1 and 2

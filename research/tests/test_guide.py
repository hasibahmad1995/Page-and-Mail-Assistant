from agent.checks import check_guide
from agent.guide import Merged, MergedRule, build_guide, check_answers

UNI = {"kind": "university or school office", "why": "", "trust_why": "proven"}
RUN = {"kind": "reference-request", "model": "m", "when": "t",
       "questions": ["When should I ask?", "What should I include?"],
       "pages": {"https://a.example/x": {"title": "A", "text": "Ask your professor at least three weeks before the deadline. "
                                                         "Choose someone who has seen your work in class or in the lab, and meet them in office hours."},
                 "https://b.example/y": {"title": "B", "text": "It is polite to ask at least three weeks before the deadline. "
                                                         "Give your referee a list of your results, your CV and a clear note on where to send the letter."},
                 "https://c.example/z": {"title": "C", "text": "Attach your CV and the program details to the email."}},
       "labels": {"1": UNI, "2": UNI, "3": UNI}}
PAGES_BY_ID = {i: p["text"] for i, p in enumerate(RUN["pages"].values(), 1)}
PAGES_BY_URL = {url: p["text"] for url, p in RUN["pages"].items()}

A1 = {"id": 1, "source": 1, "question": 1, "answer": "Ask 3 weeks early", "quote": "at least three weeks before the deadline"}
A2 = {"id": 2, "source": 2, "question": 1, "answer": "Ask 3 weeks early", "quote": "polite to ask at least three weeks"}
A3 = {"id": 3, "source": 3, "question": 2, "answer": "Attach your CV", "quote": "Attach your CV and the program details"}


def merged(*rules):
    return Merged(description="d", example_requests=["r"], disagreements=[],
                  rules=[MergedRule(section="content", rule=name, answer_ids=ids) for name, ids in rules])


def test_an_answer_whose_quote_is_not_on_its_page_is_removed():
    fake = {**A3, "id": 4, "quote": "Always attach two writing samples to the email"}
    kept, removed = check_answers([A1, fake], PAGES_BY_ID)
    assert kept == [A1] and removed[0]["why"] == "quote not found on the page"


def test_a_merged_rule_from_two_sites_is_kept_with_its_quotes_and_questions():
    guide = build_guide(RUN, [A1, A2], merged(("Ask three weeks early", [1, 2])))
    checked = check_guide(guide, PAGES_BY_URL)
    rule = checked["rules"]["content"][0]
    assert rule["evidence"] == [{"source": 1, "quote": A1["quote"]}, {"source": 2, "quote": A2["quote"]}]
    assert rule["answers"] == [1]


def test_a_merged_rule_from_one_site_is_dropped():
    guide = build_guide(RUN, [A1, A2, A3], merged(("Attach your CV", [3])))
    checked = check_guide(guide, PAGES_BY_URL)
    assert checked["rules"]["content"] == []
    assert checked["discarded_rules"][0]["why"] == "backed by 1 trusted source(s) with different content and real quotes, needs 2"


def test_the_merge_cannot_add_an_answer_that_was_not_checked():
    # answer 9 was never given (or was removed by check_answers), so it adds nothing
    guide = build_guide(RUN, [A1, A2, A3], merged(("Attach your CV", [3, 9])))
    assert guide["rules"]["content"][0]["evidence"] == [{"source": 3, "quote": A3["quote"]}]


def test_the_same_answer_listed_twice_counts_once():
    guide = build_guide(RUN, [A1, A2], merged(("Ask early", [1, 1])))
    assert len(guide["rules"]["content"][0]["evidence"]) == 1


def test_the_guide_lists_only_pages_that_some_rule_uses():
    guide = build_guide(RUN, [A1, A2, A3], merged(("Ask early", [1, 2])))
    assert [s["id"] for s in guide["sources"]] == [1, 2]


# --- example emails are not collected (moved to future work, 2 Dec 2026) ---

def test_no_step_asks_for_example_emails():
    from agent.guide import ANSWER_INSTRUCTION, PageNotes
    from agent.research import Questions, plan_questions

    class QuestionsModel:
        def with_structured_output(self, schema, include_raw):
            return self

        def invoke(self, prompt):
            return {"parsed": Questions(questions=["What should it say?"]), "raw": "raw"}

    questions, _ = plan_questions("a reference request", model=QuestionsModel())
    assert questions == ["What should it say?"]                 # no extra question added by code
    assert "examples" not in PageNotes.model_fields
    assert "example email" not in ANSWER_INSTRUCTION.lower()
    guide = build_guide(RUN, [A1, A2], merged(("Ask early", [1, 2])))
    assert "examples" not in guide

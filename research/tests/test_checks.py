import pytest

from agent.checks import check_guide, copy_groups, quote_on_page, shape_problems, site, verify_rules

PAGE_A = "Ask your professor at least three weeks before the deadline.\nAttach your CV and the program details."
PAGE_B = "It’s polite to ask at least three weeks before the deadline, and to remind them a week before."
PAGE_C = "Keep the email short: two or three short paragraphs are enough for a busy professor."
UNI, GUIDE, FARM = "university or school office", "established career or writing guide", "content farm"


def guide(rules, kinds=None):
    kinds = kinds or {}
    return {"kind": "reference-request", "description": "Asking a professor for a reference letter",
            "example_requests": ["ask my professor for a reference"],
            "questions": ["When should I ask?", "How long should it be?"],
            "rules": {"structure": rules},
            "sources": [{"id": 1, "url": "https://www.a.example/x", "title": "A", "kind": kinds.get(1, UNI)},
                        {"id": 2, "url": "https://b.example/y", "title": "B", "kind": kinds.get(2, GUIDE)},
                        {"id": 3, "url": "https://a.example/other", "title": "A again", "kind": kinds.get(3, UNI)},
                        {"id": 4, "url": "https://c.example/z", "title": "C", "kind": kinds.get(4, GUIDE)}]}


def ev(source, quote):
    return {"source": source, "quote": quote}


PAGES = {"https://www.a.example/x": PAGE_A, "https://b.example/y": PAGE_B,
         "https://a.example/other": PAGE_A, "https://c.example/z": PAGE_C}
GOOD_1 = ev(1, "at least three weeks before the deadline")
GOOD_2 = ev(2, "polite to ask at least three weeks")
EARLY = {"rule": "Ask three weeks before the deadline", "evidence": [GOOD_1, GOOD_2], "answers": [1]}


# --- the quote check ---

def test_quote_found_despite_case_curly_quotes_and_line_breaks():
    assert quote_on_page("it's polite to ASK at least three weeks", PAGE_B)[0]
    assert quote_on_page("three weeks before the deadline. Attach your CV", PAGE_A)[0]


def test_markdown_backslashes_on_the_page_do_not_hide_a_real_quote():
    page = r"I was in your \[Course Name] class and have since graduated from \[University]."
    assert quote_on_page("I was in your [Course Name] class and have since graduated", page)[0]


def test_single_and_double_quote_marks_count_as_the_same():
    page = 'If you sense hesitation or receive a polite "no," do not press the issue.'
    assert quote_on_page("If you sense hesitation or receive a polite 'no,' do not press", page)[0]


def test_invented_quote_is_caught():
    assert quote_on_page("Always ask at least six weeks before", PAGE_A) == (False, "quote not found on the page")


def test_too_short_quote_is_refused():
    assert quote_on_page("the deadline", PAGE_A) == (False, "quote shorter than 5 words")


def test_www_and_no_www_are_the_same_site():
    assert site("https://www.a.example/x") == site("https://a.example/other") == "a.example"


# --- the reliability loop ---

ARTICLE = ("How to ask for a reference letter. Ask your professor in person or by email at least three weeks "
           "before the deadline. Remind them which classes you took with them and what grades you earned. "
           "Send your CV, your statement of purpose and the list of programs with their deadlines. ")
OTHER = ("Choose a referee who knows your work well. A short polite email is best. Thank them after they send "
         "the letter and tell them how your applications went. Never ask on the day of the deadline. ")


def test_two_universities_hosting_the_same_article_count_as_one():
    g = copy_groups({"https://career.asu.example/tips": ARTICLE + "Arizona career office.",
                     "https://careers.rutgers.example/tips": ARTICLE + "Rutgers career services."})
    assert len(set(g.values())) == 1


def test_one_company_with_different_articles_counts_twice():
    g = copy_groups({"https://ca.indeed.com/a": ARTICLE, "https://uk.indeed.com/b": OTHER})
    assert len(set(g.values())) == 2


def test_copies_join_in_a_chain():
    a, b, c = ARTICLE, ARTICLE[:180] + OTHER[:150], OTHER
    g = copy_groups({"https://a.example": a, "https://b.example": b, "https://c.example": c})
    assert g["https://a.example"] == g["https://b.example"] == g["https://c.example"]


def test_a_page_sharing_only_a_small_part_is_not_a_copy():
    small_part = ARTICLE.split(". ")[1] + ". "                  # one sentence of the article, about 20% of it
    g = copy_groups({"https://a.example": ARTICLE, "https://b.example": small_part + OTHER + OTHER.upper()[::-1]})
    assert g["https://a.example"] != g["https://b.example"]


def test_a_rule_backed_only_by_copies_of_one_article_is_discarded():
    g = guide([EARLY])
    g["sources"][0]["url"], g["sources"][1]["url"] = "https://career.asu.example/tips", "https://careers.rutgers.example/tips"
    pages = {"https://career.asu.example/tips": PAGE_A + " " + PAGE_B, "https://careers.rutgers.example/tips": PAGE_B + " " + PAGE_A}
    kept, dropped, _ = verify_rules(g, pages)
    assert kept["rules"]["structure"] == []
    assert dropped[0]["why"] == "backed by 1 trusted source(s) with different content and real quotes, needs 2"


def test_rule_with_real_quotes_from_two_trusted_sites_that_answers_a_question_is_kept():
    kept, dropped, removed = verify_rules(guide([EARLY]), PAGES)
    assert kept["rules"]["structure"] == [EARLY] and dropped == [] and removed == []


def test_an_invented_quote_is_thrown_out_and_listed_but_the_rule_stays_if_two_sites_remain():
    fake = ev(4, "this sentence is not on page C")
    kept, dropped, removed = verify_rules(guide([{**EARLY, "evidence": [GOOD_1, GOOD_2, fake]}]), PAGES)
    assert kept["rules"]["structure"][0]["evidence"] == [GOOD_1, GOOD_2]
    assert dropped == []
    assert removed == [{"section": "structure", "rule": EARLY["rule"], **fake, "why": "quote not found on the page"}]


def test_an_invented_source_number_is_thrown_out():
    fake = ev(99, "at least three weeks before the deadline")
    _, _, removed = verify_rules(guide([{**EARLY, "evidence": [GOOD_1, GOOD_2, fake]}]), PAGES)
    assert removed[0]["why"] == "invented source (never shown to the model)"


def test_an_invented_quote_leaving_one_site_discards_the_rule():
    rule = {**EARLY, "evidence": [ev(1, "Always ask at least six weeks before"), GOOD_2]}
    kept, dropped, _ = verify_rules(guide([rule]), PAGES)
    assert kept["rules"]["structure"] == []
    assert dropped[0]["why"] == "backed by 1 trusted source(s) with different content and real quotes, needs 2"


def test_a_too_short_quote_is_removed_but_the_rule_stays_if_two_sites_remain():
    rule = {**EARLY, "evidence": [GOOD_1, GOOD_2, ev(4, "short paragraphs")]}
    kept, _, removed = verify_rules(guide([rule]), PAGES)
    assert kept["rules"]["structure"][0]["evidence"] == [GOOD_1, GOOD_2]
    assert removed[0]["why"] == "quote shorter than 5 words"


def test_a_quote_from_an_untrusted_source_does_not_count():
    kept, dropped, removed = verify_rules(guide([EARLY], kinds={2: FARM}), PAGES)
    assert kept["rules"]["structure"] == []
    assert removed[0]["why"] == "untrusted source (content farm)"
    assert dropped[0]["why"].startswith("backed by 1 trusted source(s)")


def test_a_source_with_no_kind_does_not_count():
    g = guide([EARLY])
    del g["sources"][1]["kind"]
    _, _, removed = verify_rules(g, PAGES)
    assert removed[0]["why"] == "untrusted source (no kind)"


def test_two_pages_from_the_same_site_are_not_two_sources():
    rule = {**EARLY, "evidence": [ev(1, "Attach your CV and the program details"),
                                  ev(3, "Attach your CV and the program details")]}
    kept, dropped, _ = verify_rules(guide([rule]), PAGES)
    assert kept["rules"]["structure"] == []
    assert dropped[0]["why"] == "backed by 1 trusted source(s) with different content and real quotes, needs 2"


def test_a_page_that_was_never_fetched_backs_nothing():
    kept, _, _ = verify_rules(guide([EARLY]), {"https://www.a.example/x": PAGE_A})     # page B is missing
    assert kept["rules"]["structure"] == []


def test_a_rule_that_answers_no_question_is_discarded():
    for answers in ([], [9]):                                   # none, or a question that was never asked
        kept, dropped, _ = verify_rules(guide([{**EARLY, "answers": answers}]), PAGES)
        assert kept["rules"]["structure"] == []
        assert dropped[0]["why"] == "answers none of the questions asked"


# --- the whole check ---

def test_the_checked_guide_lists_only_sources_that_back_something_kept():
    g = guide([EARLY, {**EARLY, "rule": "Uses page C only once", "evidence": [ev(4, "two or three short paragraphs are enough")]}])
    checked = check_guide(g, PAGES)
    assert [s["id"] for s in checked["sources"]] == [1, 2]          # 3 never used; 4 backed only a discarded rule
    assert checked["discarded_rules"][0]["rule"] == "Uses page C only once"


def test_a_guide_with_the_wrong_shape_is_refused():
    with pytest.raises(ValueError, match="'evidence' must be a list"):
        check_guide(guide([{"rule": "r", "evidence": [{"source": "one", "quote": "q"}], "answers": [1]}]), PAGES)


# --- the shape check ---

def test_a_good_guide_has_no_shape_problems():
    assert shape_problems(guide([EARLY])) == []


def test_shape_problems_are_named():
    assert shape_problems([]) == ["the guide is not a JSON object"]
    assert "'rules' is missing or not a dict" in shape_problems({"kind": "x", "description": "",
                                                                 "example_requests": [], "sources": []})
    probs = shape_problems(guide([{"rule": "", "evidence": []}, {"rule": "r", "evidence": "x"}]))
    assert probs == ["structure rule 1: 'rule' is missing or empty",
                     "structure rule 2: 'evidence' must be a list of {source: number, quote: text}"]

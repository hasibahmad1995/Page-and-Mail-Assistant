from agent.checks import TRUSTED_KINDS, agree, prove_label

URL = "https://careered.stanford.edu/blog/asking-for-references"
TITLE = "How to Ask for a Reference | Stanford Career Education"
TEXT = ("Written by Maria Lopez, Senior Career Coach.\n"
        "Ask your professor at least three weeks before the deadline.")
UNI = "university or school office"


def label(**changes):
    return {"kind": UNI, "who": "Maria Lopez", "expertise": "Senior Career Coach",
            "purpose": "to help the reader", "why": "a university career office page", **changes}


def prove(lab):
    return prove_label(lab, URL, TITLE, TEXT)


def test_a_trusted_label_with_both_proofs_on_the_page_stays_trusted():
    out = prove(label())
    assert out["kind"] == UNI and out["trust_why"] == "proven"


def test_a_missing_who_makes_the_page_untrusted():
    out = prove(label(who=""))
    assert out["kind"] == f"unproven: {UNI}" and out["kind"] not in TRUSTED_KINDS
    assert out["trust_why"].startswith("who not proven")


def test_an_invented_name_makes_the_page_untrusted():
    out = prove(label(who="Professor John Smith"))
    assert out["trust_why"] == "who not proven: quote not found on the page"


def test_an_invented_expertise_makes_the_page_untrusted():
    out = prove(label(expertise="Professor of English"))
    assert out["trust_why"] == "expertise not proven: quote not found on the page"


def test_a_name_found_only_in_the_title_counts():
    out = prove(label(who="Stanford Career Education", expertise="Career Education"))
    assert out["trust_why"] == "proven"


def test_a_page_made_to_sell_is_untrusted_even_with_good_proofs():
    out = prove(label(purpose="to sell a product"))
    assert out["kind"] == f"unproven: {UNI}"
    assert out["trust_why"].startswith("purpose is 'to sell a product'")


def test_an_untrusted_label_stays_untrusted_even_with_good_proofs():
    out = prove(label(kind="content farm"))
    assert out["kind"] == "content farm" and out["trust_why"] == "untrusted kind"


def test_a_one_word_name_counts_when_it_is_in_the_address():
    out = prove_label(label(who="Stanford", expertise="Academic Advising"),
                      "https://advising.stanford.edu/handbook", "Handbook", "Academic Advising handbook.")
    assert out["trust_why"] == "proven"


def test_a_web_address_given_as_the_name_does_not_count():
    out = prove_label(label(kind="established career or writing guide", who="upjourney.com"),
                      "https://upjourney.com/x", "Tips", "Senior Career Coach tips")
    assert out["trust_why"].startswith("who not proven")


def test_a_one_word_name_not_in_the_address_does_not_count():
    out = prove(label(who="Harvard"))
    assert out["trust_why"].startswith("who not proven")


# --- several labelling runs ---

GOOD = {"kind": UNI, "trust_why": "proven"}
FARM = {"kind": "content farm", "trust_why": "untrusted kind"}


def test_a_page_trusted_by_every_run_stays_trusted():
    out = agree([{1: GOOD}, {1: GOOD}, {1: GOOD}])
    assert out[1]["kind"] == UNI and out[1]["runs"] == [UNI, UNI, UNI]


def test_two_of_three_trusted_runs_make_the_page_trusted():
    out = agree([{1: GOOD}, {1: FARM}, {1: GOOD}])
    assert out[1]["kind"] == UNI and out[1]["runs"] == [UNI, "content farm", UNI]


def test_one_of_three_trusted_runs_leaves_the_page_untrusted():
    out = agree([{1: FARM}, {1: FARM}, {1: GOOD}])
    assert out[1]["kind"] == "content farm"
    assert out[1]["trust_why"] == "runs disagree: 1 of 3 trusted"


def test_when_one_run_failed_both_runs_left_must_agree():
    assert agree([{1: GOOD}, {1: GOOD}])[1]["kind"] == UNI
    assert agree([{1: GOOD}, {1: FARM}])[1]["kind"] == "content farm"


def test_a_run_that_left_the_page_out_counts_as_not_trusted():
    out = agree([{1: GOOD}, {}, {}])
    assert out[1]["kind"] not in TRUSTED_KINDS and out[1]["runs"] == [UNI, "not labelled", "not labelled"]
    assert agree([{1: GOOD}, {}, {1: GOOD}])[1]["kind"] == UNI       # 2 of 3 still trusted


# --- a university label needs a university address ---

def test_a_university_label_on_a_non_university_address_is_untrusted_even_with_good_proofs():
    text = "Written by Maria Lopez, Senior Career Coach, Stanford Career Education."
    out = prove_label(label(), "https://career-tips-farm.com/ask", "Stanford Career Education", text)
    assert out["kind"] == f"unproven: {UNI}"
    assert out["trust_why"] == "address is not a university address: career-tips-farm.com"


def test_academic_endings_count_as_university_addresses():
    from agent.domains import is_university
    for url in ["https://ocs.yale.edu/x", "https://www.ox.ac.uk/x", "https://unimelb.edu.au/x"]:
        assert is_university(url, domains=frozenset())


def test_a_university_on_an_ordinary_ending_counts_when_it_is_in_the_list():
    from agent.domains import is_university
    assert is_university("https://www.ugent.be/student", domains=frozenset({"ugent.be"}))
    assert not is_university("https://ugent-tips.be/student", domains=frozenset({"ugent.be"}))
    assert not is_university("https://hiredepaul.org/blog", domains=frozenset({"depaul.edu"}))


def test_other_trusted_kinds_are_not_checked_by_address():
    out = prove_label(label(kind="established career or writing guide"), "https://career-guide.com/x", TITLE, TEXT)
    assert out["trust_why"] == "proven"

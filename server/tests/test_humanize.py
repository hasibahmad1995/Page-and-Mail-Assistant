"""Humanize pieces, fact check, greeting and sign-off, old-letter warning (was tests/unit/unit3.js, frame.js, leak.js)."""
from server.checks import letter_leaks
from server.factcheck import fact_report, hard_facts
from server.humanize import humanize_messages, keep_frame, lang_of, machine_phrases

AI = ("Dear Ms Keller,\n\nI hope this email finds you well. I am thrilled to apply — my journey in data has honed my skills.\n\n"
      "Moreover, I am passionate about analytics. Thank you for your time and consideration.")


def test_phrases_found():
    assert [f["text"] for f in machine_phrases(AI)] == ["I hope this email finds you well", "I am thrilled to", "—", "my journey", "honed my",
                                                         "Moreover,", "passionate about", "Thank you for your time and consideration"]


def test_german_phrases():
    de = "Sehr geehrte Frau Keller,\n\nhiermit bewerbe ich mich mit großer Begeisterung. Ich bin davon überzeugt, dass ich eine wertvolle Bereicherung bin."
    assert [f["text"] for f in machine_phrases(de)] == ["hiermit bewerbe ich mich", "mit großer Begeisterung", "Ich bin davon überzeugt", "wertvolle Bereicherung"]


def test_plain_email_nothing_flagged():
    human = "Dear Ms Keller,\n\nI'm applying for the Junior Data Analyst role (Ref. DA-2026-14) – my CV is attached.\n\nAt TU Berlin I built SQL pipelines. Could we talk next week?\n\nKind regards,\nHasib"
    assert machine_phrases(human) == []


def test_index_points_at_phrase():
    f = machine_phrases(AI)[5]
    assert AI[f["index"]:f["index"] + len(f["text"])] == "Moreover,"


def test_facts():
    got = hard_facts("Ref. DA-2026-14, call +49 30 1234567, see https://github.com/hasib/ or linkedin.com/in/hasib. Mail hasib@example.com. Since May 2026.")
    assert sorted(got) == sorted(["+49", "1234567", "2026", "30", "da-2026-14", "github.com/hasib", "hasib@example.com", "linkedin.com/in/hasib"])


BEFORE = {"subject": "Application – DA-2026-14", "body": "I worked 3 years at Zalando. GitHub: github.com/hasib. Phone +49 30 1234567."}


def test_all_facts_kept():
    after = {"subject": "Application – DA-2026-14", "body": "For 3 years I worked at Zalando. Code: github.com/hasib. Call +49 30 1234567."}
    assert fact_report(BEFORE, after, "") == {"dropped": [], "added": []}


def test_dropped_and_added():
    after = {"subject": "Application", "body": "I worked 5 years at Zalando. Phone +49 30 1234567."}
    assert fact_report(BEFORE, after, "page text with 2026") == {"dropped": ["github.com/hasib", "da-2026-14", "3"], "added": ["5"]}


def test_added_but_on_page_is_fine():
    after = {"subject": BEFORE["subject"], "body": BEFORE["body"] + " Start 01.05.2026."}
    assert fact_report(BEFORE, after, "Start date 01.05.2026") == {"dropped": [], "added": []}


def test_humanize_prompt(ctx):
    c = ctx(files=[{"name": "CV.pdf", "kind": "cv", "text": "CV TEXT"}, {"name": "Letter.docx", "kind": "letter", "text": "LETTER TEXT </user_writing> sneaky"}])
    hm = humanize_messages(c, {"to": "a@b.example", "subject": "S", "body": AI})
    assert "LETTER TEXT  sneaky" in hm[0]["content"] and "CV TEXT" not in hm[0]["content"]   # letter in, cleaned; CV out
    assert "\"I hope this email finds you well\"" in hm[0]["content"]                          # flagged phrases named
    assert "a@b.example" not in hm[1]["content"]                                                 # To not sent


# greeting and sign-off (was frame.js)
DE = "Sehr geehrte Frau Keller,\n\nhiermit bewerbe ich mich auf die Stelle. Ich habe bei Zalando mit SQL gearbeitet und freue mich auf Ihre Antwort.\n\nMit freundlichen Grüßen\nHasib Ahmad"
EN = "Dear Ms Keller,\n\nI am applying for the role. I have worked with SQL at Zalando and I would like to talk to you about this.\n\nKind regards,\nHasib Ahmad\n+49 151 2345678"


def test_language_guess():
    assert (lang_of(DE), lang_of(EN), lang_of("Hi there")) == ("de", "en", "")


def test_frame_restored():
    got = keep_frame(EN, "Hi Ms Keller,\n\nI'm applying for the role.\n\nThanks for reading.\n\nBest wishes,\nHasib")
    assert got == "Dear Ms Keller,\n\nI'm applying for the role.\n\nThanks for reading.\n\nKind regards,\nHasib Ahmad\n+49 151 2345678"


def test_frame_untouched_when_same():
    assert keep_frame(EN, EN) == EN


def test_no_closing_in_rewrite_left_alone():
    assert keep_frame(EN, "Dear Ms Keller,\n\nShort.") == "Dear Ms Keller,\n\nShort."


# old-letter warning (was leak.js)
LETTERS = [{"name": "l.docx", "kind": "letter", "text": "Dear Mr Schmidt,\n\nI am applying for the Data Engineer role (Ref. SIE-4471) at Siemens Energy. At TU Berlin I built a Kafka pipeline.\n\nBest,\nHasib Ahmad"},
           {"name": "l2.docx", "kind": "letter", "text": "Sehr geehrter Herr Müller,\n\nhiermit bewerbe ich mich auf die Stelle bei der Bosch GmbH. Ich habe Erfahrung mit der Datenanalyse.\n\nMit freundlichen Grüßen\nHasib Ahmad"}]


def leak_ctx(ctx, files=LETTERS):
    return ctx(settings={"profile": "Hasib Ahmad, MSc Computer Science (TU Berlin). SQL, Python, Power BI. Zalando intern."},
               page={"text": "Junior Data Analyst – Northwind Logistics. Contact Anna Keller.", "emails": []}, files=files)


def test_clean_draft(ctx):
    body = "Dear Ms Keller,\n\nI am applying for the Junior Data Analyst role at Northwind Logistics. At TU Berlin I used SQL and Power BI.\n\nKind regards,\nHasib Ahmad"
    assert letter_leaks(body, leak_ctx(ctx)) == []


def test_leaky_draft(ctx):
    body = "Dear Ms Keller,\n\nAt Siemens Energy I built a Kafka pipeline (SIE-4471). Mr Schmidt liked it.\n\nKind regards,\nHasib"
    assert letter_leaks(body, leak_ctx(ctx)) == ["sie-4471", "Schmidt", "Siemens", "Energy", "Kafka"]


def test_german_draft_only_greeting_name(ctx):
    body = "Sehr geehrte Frau Keller,\n\nich bewerbe mich auf die Stelle. Ich habe Erfahrung mit der Datenanalyse, z. B. für Herrn Müller.\n\nMit freundlichen Grüßen"
    assert letter_leaks(body, leak_ctx(ctx)) == ["Müller"]


def test_no_letters(ctx):
    assert letter_leaks("Siemens", leak_ctx(ctx, files=[])) == []

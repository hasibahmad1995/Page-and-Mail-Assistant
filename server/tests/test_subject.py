"""The subject writer (research/subject.py), with a fake model (no AI needed)."""
from server import paid
from server.research import subject
from server.research.subject import NOTE_SUBJECT_FAILED, NOTE_SUBJECT_NUMBER, Subject, write_subject

from .conftest import make_ctx

ASKED = "write to the hiring team and apply, my name is Sam Carter"
PAGE = {"title": "Data Analyst – Corvex", "url": "u", "emails": [],
        "text": "Corvex is hiring a Data Analyst. Reference 2291. Apply by 30 January."}
BODY = "Dear Hiring Team,\n\nI am applying for the Data Analyst position.\n\nBest regards,\nSam Carter"


def ctx(draft=None, page=PAGE):
    c = make_ctx(page=page, draft=draft, settings={"baseUrl": paid.PAID_BASE_URL, "model": paid.PAID_MODEL, "apiKey": "k"},
                 messages=[{"role": "user", "content": "an older message"}, {"role": "assistant", "content": "ok"},
                           {"role": "user", "content": ASKED}])
    return c.model_copy(update={"paid": True})


def fake(monkeypatch, out):
    """The judge's model replies out (a subject text, or an exception is raised). Returns the prompts and models."""
    seen = {"prompts": [], "models": []}

    class Fake:
        def with_structured_output(self, schema):
            assert schema is Subject
            return self

        async def ainvoke(self, messages):
            seen["prompts"].append(messages[0]["content"])
            if isinstance(out, Exception):
                raise out
            return out if isinstance(out, Subject) else Subject(subject=out)

    def research_model(settings):
        seen["models"].append(settings.model)
        return Fake()
    monkeypatch.setattr(subject, "research_model", research_model)
    return seen


async def test_the_subject_is_written_by_the_judge_model_from_the_body_the_page_and_the_latest_message(monkeypatch):
    seen = fake(monkeypatch, ' "Application for Data Analyst (Ref 2291) – Sam Carter" ')
    assert await write_subject(ctx(), BODY) == ("Application for Data Analyst (Ref 2291) – Sam Carter", [])
    p = seen["prompts"][0]
    assert seen["models"] == [paid.PAID_JUDGE_MODEL]
    assert BODY in p and "Reference 2291" in p and "Data Analyst – Corvex" in p
    assert ASKED in p and "an older message" not in p            # only the user's latest message
    assert "already had this subject" not in p                    # no draft subject: no keep rule


async def test_a_number_in_neither_the_users_words_nor_the_page_gets_a_note(monkeypatch):
    fake(monkeypatch, "Application for Data Analyst (Ref 7734) – Sam Carter")
    assert await write_subject(ctx(), BODY) == ("Application for Data Analyst (Ref 7734) – Sam Carter",
                                                [NOTE_SUBJECT_NUMBER])


async def test_an_old_subject_is_given_to_keep_and_a_kept_one_gets_no_number_note(monkeypatch):
    draft = {"to": "", "subject": "Order 55 – damaged parcel", "body": "old body"}
    seen = fake(monkeypatch, Subject(keep=True, subject="Order 55 – a damaged parcel, sorry"))
    assert await write_subject(ctx(draft=draft), BODY) == ("Order 55 – damaged parcel", [])   # code keeps it
    assert 'already had this subject: "Order 55 – damaged parcel". Set keep to true' in seen["prompts"][0]
    fake(monkeypatch, Subject(keep=False, subject="Order 56 – refund"))
    assert await write_subject(ctx(draft=draft), BODY) == ("Order 56 – refund", [NOTE_SUBJECT_NUMBER])
    fake(monkeypatch, Subject(keep=True, subject="Hello"))                # keep without an old subject: the new one
    assert await write_subject(ctx(), BODY) == ("Hello", [])


async def test_a_failed_call_keeps_the_old_subject_or_says_one_is_missing(monkeypatch):
    fake(monkeypatch, ValueError("bad"))
    draft = {"to": "", "subject": "Old subject", "body": "old body"}
    assert await write_subject(ctx(draft=draft), BODY) == ("Old subject", [])
    assert await write_subject(ctx(), BODY) == ("", [NOTE_SUBJECT_FAILED])


async def test_an_empty_reply_counts_as_failed(monkeypatch):
    fake(monkeypatch, "  ")
    assert await write_subject(ctx(), BODY) == ("", [NOTE_SUBJECT_FAILED])


async def test_without_a_page_the_prompt_says_so(monkeypatch):
    seen = fake(monkeypatch, "Hello")
    await write_subject(ctx(page={"title": "", "url": "", "text": "", "emails": []}), BODY)
    assert "(no title):\n(no page)" in seen["prompts"][0]

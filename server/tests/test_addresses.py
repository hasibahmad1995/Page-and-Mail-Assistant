"""Addresses: only real ones go into To; emails in replies are found (was tests/unit/unit2.js)."""
import pytest

from server.email_parse import checked_draft, emails_in, plain_email, saved_text
from server.models import Draft, Message, Page

A = "anna.keller@northwind-logistics.example"
F = "anna.virtanen@uni.fi"
P2 = Page(text="a", emails=[A, "privacy@northwind-logistics.example"])
DISGUISED = Page(text="Contact: anna.virtanen (at) uni (piste) fi", emails=[])


def to_of(email_to, page, messages=()):
    return checked_draft({"to": email_to, "subject": "s", "body": "b"}, page, list(messages), Draft())["to"]


def test_real_address_found():
    assert emails_in("Contact: " + F + ".") == [F]


@pytest.mark.parametrize("disguise", [
    "anna.virtanen [at] uni [dot] fi", "anna.virtanen (at) uni (piste) fi", "anna.virtanen miukumauku uni piste fi",
    "anna.virtanen snabel-a uni punkt fi", "anna.keller (at) northwind-logistics (dot) example",
    "anna.keller [ät] northwind-logistics [punkt] example"])
def test_disguise_not_found(disguise):
    assert emails_in("Contact: " + disguise + ".") == []


def test_valid_to_kept():
    assert to_of(A, P2) == A


def test_invented_to_empty_when_two_found():
    assert to_of("hr@northwind.example", P2) == ""


def test_raw_disguise_from_model_empty():
    assert to_of("anna.keller [at] x", P2) == ""


def test_one_candidate_fills_to():
    assert to_of("", Page(emails=[A])) == A


def test_decoded_guess_not_put_in_to():
    assert to_of(F, DISGUISED) == ""


def test_made_up_address_not_put_in_to():
    assert to_of("hr@uni.fi", DISGUISED) == ""


def test_user_typed_address_allowed():
    assert to_of("me@private.example", P2, [Message(role="user", content="send it to me@private.example")]) == "me@private.example"


def test_address_in_saved_info_or_files_allowed():
    from .conftest import make_ctx
    ctx = make_ctx(settings={"profile": "My landlord Tom Reyes: tom.reyes@mail.example."},
                   files=[{"name": "cv.txt", "kind": "cv", "text": "Referee: ken.ito@mareo.example"}])
    for addr in ["tom.reyes@mail.example", "ken.ito@mareo.example"]:
        got = checked_draft({"to": addr, "subject": "s", "body": "b"}, DISGUISED, [], Draft(), saved_text(ctx))
        assert got["to"] == addr
    assert to_of("tom.reyes@mail.example", DISGUISED) == ""              # without the saved info: not allowed


def test_user_typed_decoded_address_allowed():
    assert to_of(F, DISGUISED, [Message(role="user", content="her address is " + F)]) == F


def test_plain_email_found():
    assert plain_email("Sure, here it is:\n\nDear Ms. Keller,\n\nI am applying for the role.\n\nKind regards,\nHasib")


def test_plain_email_body_starts_at_greeting():
    assert plain_email("Here:\nDear Ms. Keller,\n\nText.\n\nBest,\nH")["body"].split("\n")[0] == "Dear Ms. Keller,"


def test_normal_answer_not_an_email():
    assert plain_email("Anna Keller handles applications.\nHi there is not a greeting line in this sentence because it goes on and on and on and on.") is None

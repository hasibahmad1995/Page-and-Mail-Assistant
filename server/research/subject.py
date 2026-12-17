"""Paid mode: the email's subject, written after the body is final (Hasib, 17 Dec 2026: "first the email is written,
then from the context we write the subject. So, if the mail is right, then the subject shouldn't be out of nowhere").

Before, the agent wrote the subject together with the body, and nothing checked the subject: only the body's
sentences were proven (code review of 15 Dec 2026, finding 3). Now the agent writes only the body; once the body
has passed its checks, one call to the judge's model (cheap, and not the writer) writes the subject from the final
body, the web page and the user's latest message. A number in the subject that is in neither the user's words nor
the page gets a note, by the same number rule as the body's sentences (claims.numbers).
"""
import logging

from pydantic import BaseModel, Field

from ..paid import judge_settings
from .advice import research_model
from .claims import numbers, page_text, user_text

log = logging.getLogger("research")

SUBJECT_INSTRUCTION = """Write the subject line for the email below. The email is final: its facts have been checked.

Rules:
- Say what the email is about in a few words. Take it from the email itself: the subject states no fact that the
  email does not state.
- Only two things may come from the web page instead: the name of the position, course or item the email is
  about, as the page names it, and a reference number the page gives for it.
- A job application: "Application for <position> – <sender's name>", with the reference number if the page has one.
- If the email answers an email shown on the page, the subject is "Re: " and that email's subject.
- Write in the language of the email.{old}

The user's latest message:
{asked}

The email:
{body}

The web page ({title}):
{page}"""

OLD_SUBJECT = """
- The email already had this subject: "{subject}". Set keep to true to keep it as it is. Set keep to false only if
  the user's latest message asks to change the subject, or the old subject now says something the email does not
  say; then write a new one. A request about the email's tone or length ("make it friendlier", "make it shorter") is
  about the body: keep the subject. When unsure, keep it."""

NOTE_SUBJECT_NUMBER = ("The subject has a number that is not in your words or on the page: check it before you "
                       "send.")
NOTE_SUBJECT_FAILED = "The subject could not be written this time: please add one."


class Subject(BaseModel):
    # keep comes first, so it is decided before a subject is written. Asked only to keep the old subject word for
    # word, Haiku rewrote it in 3 of 3 live runs for "make it a bit more friendly", once wrongly ("to Thursday, a bit
    # later"), 17 Dec 2026; now code keeps it.
    keep: bool = Field(False, description="true: keep the email's old subject as it is (only when it had one)")
    subject: str = Field("", description="the new subject line only; empty when keep is true")


async def write_subject(ctx, body) -> tuple[str, list[str]]:
    """(subject, notes) for the final body. If the call fails, the old subject (or none) and a note."""
    asked = next((m.content for m in reversed(ctx.messages) if m.role == "user"), "")
    old = ctx.draft.subject.strip()
    page = page_text(ctx)
    prompt = SUBJECT_INSTRUCTION.format(old=OLD_SUBJECT.format(subject=old) if old else "", asked=asked, body=body,
                                        title=ctx.page.title or "no title", page=page or "(no page)")
    try:
        out = await research_model(judge_settings(ctx)).with_structured_output(Subject).ainvoke(
            [{"role": "user", "content": prompt}])
        subject = old if old and out.keep else " ".join(out.subject.split()).strip('"')
    except Exception as e:                                            # noqa: BLE001  the email is kept, with a note
        log.warning("subject writer failed: %s", type(e).__name__)
        subject = ""
    if not subject:
        return old, ([] if old else [NOTE_SUBJECT_FAILED])
    if subject == old:                    # the user's own draft subject, kept: not the writer's
        return subject, []
    unknown = numbers(subject) - numbers(user_text(ctx) + "\n" + page)
    return subject, ([NOTE_SUBJECT_NUMBER] if unknown else [])

"""The quick word check in front of the router: three sentence sets (was printed by tests/unit/unit2.js).

Each set scored full marks before the move to Python; these tests keep it that way. (text, wants an email, draft open)
"""
import pytest

from server.routing import wants_draft

SETS = {
    "built": [("Whom should I contact about this job, and how?", 0, 0), ("What's the contact email?", 0, 0), ("Summarize this job in 3 bullets.", 0, 0),
              ("How well do I fit this job?", 0, 0), ("What should I mention in my email?", 0, 0), ("Is the email address on the page the right one to apply to?", 0, 1),
              ("Write the application email.", 1, 0), ("Draft a short email to Anna.", 1, 0), ("Can you write me a mail for this?", 1, 0),
              ("Schreib mir eine Bewerbungsmail.", 1, 0), ("Make it shorter.", 1, 1), ("Rewrite it in German.", 1, 1)],
    "earlier": [("I want to apply, help me with the email", 1, 0), ("give me an email for this position", 1, 0), ("email the contact person for me", 1, 0),
                ("need a cold email to the professor about PhD openings", 1, 0), ("send a follow up to Anna", 1, 0), ("generate an application mail", 1, 0),
                ("mail for this job pls", 1, 0), ("Kannst du eine E-Mail an die Professorin schreiben?", 1, 0), ("fix the grammar", 1, 1), ("too long, cut it down", 1, 1),
                ("don't mention my thesis", 1, 1), ("change the greeting to Dear Anna", 1, 1), ("tone it down a bit", 1, 1), ("now in english", 1, 1),
                ("make the subject more specific", 1, 1), ("what's the salary?", 0, 0), ("are they hiring internationals?", 0, 0), ("does the professor have funding?", 0, 0),
                ("who do I send my CV to", 0, 0), ("what language should the email be in?", 0, 0), ("explain the requirements in simple words", 0, 0), ("thanks!", 0, 1),
                ("looks good", 0, 1), ("what's wrong with my draft?", 0, 1), ("should I mention my GPA in the email?", 0, 0), ("I wrote the email myself, is the tone ok?", 0, 1),
                ("where is the office?", 0, 0), ("compare this job with my profile", 0, 0), ("is Anna the right person to write to?", 0, 0), ("ok", 0, 1)],
    "fresh": [("could you put together an email asking if the position is still open?", 1, 0), ("I'd like to email Prof. Weber about a PhD", 1, 0),
              ("Please prepare my application email", 1, 0), ("let's write to the hiring manager", 1, 0), ("shorter", 1, 1), ("add that I can start in May", 1, 1),
              ("more confident please", 1, 1), ("sign as Dr. Hasib Ahmad", 1, 1), ("Write a thank-you note after my interview", 1, 0), ("Antworte auf Deutsch", 0, 0),
              ("what's the reference number?", 0, 0), ("Do I need a cover letter?", 0, 0), ("Tell me what the team does", 0, 0), ("is the deadline passed?", 0, 1),
              ("what's the best time to send the email?", 0, 0), ("I already sent an email last week", 0, 0), ("great, thanks", 0, 1), ("who is the contact person?", 0, 0),
              ("the email address is wrong", 0, 1), ("Is there a phone number?", 0, 0)],
}


@pytest.mark.parametrize("name", SETS)
def test_sentence_set(name):
    misses = [("missed request: " if want else "false alarm: ") + t for t, want, draft in SETS[name] if wants_draft(t, bool(draft)) != bool(want)]
    assert misses == []

# Changelog

What was added or changed, by date. The full story with tests and numbers is in `docs/project-log.html`.

## 18 Dec 2026

- **Clear draft is now called "New email"**, with a tooltip that says the chat stays. It names what the button does since the change below. 1 new panel test. Project log chapter 21s.
- **Clear draft starts a fresh email:** it also closes an open question form and resets the question count, so the next request is a new email for sure. 2 new panel tests. Project log chapter 21p.
- **Review finding 6** (a failed "Just write it" does not bring the form back): checked, not worth fixing; pressing Draft again recovers in one step.
- **A failed send keeps the form's answers** (review finding 7): the form opens again with the answers filled in and a "Try again" button, instead of empty. 3 new panel tests. Project log chapter 21r.
- **No fixed number of questions:** the agent asks one question for each missing fact; code keeps at most 10, only as a safety net (it was 3, with no test behind it). Live, 7 requests before and after ($0.029, `tests/history/question-cap/`): the agent asked about all 28 needed facts in both versions and asked nothing when nothing was needed; the question judge dropped 8 of the 28 (open). Project log chapter 21q.
- Recorded Hasib's design ideas for later: a skipped question is never asked again, and a review form after the email is written.

## 17 Dec 2026

- **Research recorded** (no code changed, project log chapter 21o): why each paid model was chosen; the app has two agents (search and email) that pass data one way through code; which web-research protections are code and which are only a prompt; prompt injection against published sources (spotlighting, the "lethal trifecta", OWASP LLM01). Found: the injection check never sees the research pages or the tips.

- **The subject is written after the body** (paid mode, review finding 3). Before, the agent wrote the subject with the body, and nothing checked it. Now the agent hands in only the body (`submit_email(to, body)`); once the body has passed its checks, `server/research/subject.py` writes the subject from it with one call to the judge's model, and notes a number that is in neither the user's words nor the page. 9 new tests. Live on 58 saved emails: no made-up number or fact ($0.0040, `tests/history/subject-writer/`). Project log chapter 21m.

- **The user's own sentences in the draft box count as their words** (paid mode, review finding 5). The panel keeps the text the AI last put in the box and sends it as `aiDraft`; the server counts the draft's other sentences as the user's words (`claims.typed_by_user`) and lists them for the agent. Before, asking for a change could drop a sentence the user typed. 10 new tests; live, the typed sentence was kept 2 of 2 times, 0 of 2 before (`tests/history/draft-typed/`). Project log chapter 21n.
- **Subject writer:** it now says whether to keep the old subject before writing one, and code keeps it exactly. Live: "make the subject shorter" and a changed email change it (6 of 6); "make it a bit more friendly" still changed it, so a rule was added: a request about tone or length keeps the subject, and when unsure it is kept. Then 9 of 9 right ($0.0008).

## 16 Dec 2026

No app code changed. Tests only, all kept in `tests/history/`.

- **Subject check** (`subject-check/`, free): 148 subjects from earlier tests, no made-up number found.
- **Review finding 4, form answers lose their question** (`judge-form-answers/`, about $0.02 in all): 5 ways to help the judge were tested. Only one works: an AI step rewrites each question and answer into one plain sentence first (42 of 42 right), and the judge checks against that. Not built yet: parked, with build steps in project log chapter 21l. Found on the way: the judge does not catch a sentence that says the opposite of its proof.
- **Older test data saved:** the email agent tests of 5 to 11 Dec (19 MB) moved from a temporary folder to `tests/history/email-agent-eval/`, kept out of git.

## 15 Dec 2026

On the branch `paid-email-agent`, not merged into `main` yet.

- **The email agent** (paid mode, built 6 to 11 Dec, `server/research/email_agent.py`): one agent asks only for missing facts (in a form with Skip), writes the email, and proves each sentence with the user's exact words. Code checks the words, and a second model (Claude Haiku, `server/research/proof_judge.py`) judges the meaning. It replaces the old ask step (`server/research/ask.py`, removed). Project log chapters 21h to 21k.
- **Code review** of the branch: 10 problems found (5 important, 5 small), listed in project log chapter 21l.
- **Fixed:** with the Draft button, the note "Not asked, because the email can do without it: ..." was lost, so the user never learned that a fact was skipped. The chat already showed it. New test in `server/tests/test_api.py`.
- **Fixed:** in paid mode, when the agent wrote no email, the Draft button put its text ("I could not finish the email this time...") in the draft box as an "unexpected layout", replacing the user's draft. The paid Draft button now has its own path: the draft stays and the text is shown as a notice. Free mode's "unexpected layout" is unchanged.
- `docs/design-notes.html` and its PDF stay out of git (decided 3 Nov), now also in `.gitignore`.
- Tests: 259 server checks and 30 panel checks pass (1 more needs phi3 loaded in Ollama).

## 6 Dec 2026

Paid mode, built 2 to 6 Dec. Free mode works as before.

- **Paid mode switch** in Settings, off by default, with usage terms and an "I agree" box (the server refuses paid requests without the current terms). On: the app's own models via OpenRouter (keys in `server/.env`, never in git); the user's key is not sent.
- **Web advice** (`server/research/`): the AI names the kind of email and looks it up in a saved guide (SQLite on this computer, reused for 90 days). A new kind is researched on the web: questions, a search loop the model controls, advice per page, merge, duplicates removed. Safe fetching: https and public addresses only, Google Safe Browsing, robots.txt, size and time limits. Thinking off on OpenRouter took a research run from 203-483 s to 16-17 s. The panel shows the tips and their sources.
- **Advice on sounding like a person** is researched once, reused, and looked up at the same time as the email advice. The writer uses it only for wording, never for new offers, plans or details.
- **Humanize is free mode only.** In paid mode the email is written to sound like a person from the start, so the button is hidden; the server refuses a paid Humanize request.
- **Questions before writing:** one AI call lists the facts the email will use and asks up to 3 questions when facts about the user are missing, with a "Just write it" button. Facts about the user come only from the user, never from the page.
- **Fact check after writing:** an AI lists each claim with the words that back it; code checks the words and every number against the user's words, or the page for facts about the job or company. Offers, plans and requests also need a source. Unbacked claims are rewritten once, then removed by code.
- **Safety check** (`server/guard.py`, gpt-oss-safeguard): harmful requests are refused; hidden instructions in the page, CV and cover letters are cut out. Live: 8/8 on each of 4 small sets.
- Both modes: the prompt no longer asks for "a concrete fact in every paragraph" or for contact details the saved info does not have (both pushed the model to invent).
- Test of the stricter fact check plus the human-writing advice, 99 requests, written down before the run: made-up details per email 1.06 → 1.06 (failed, p = 0.46), facts kept 95.0% → 95.4%, 97/99 delivered, median 33 s → 27 s. The check removes many made-up details, but the advice makes the writer add about as many small ones.
- Tests: 241 server checks and 27 panel checks pass.

## 29 Nov 2026

- Word check removed. A fixed list of email words ("write", "draft", "make it shorter") used to send messages straight to the email step, past the AI. It turned comments like "more coffee needed before I send it" into emails. Now the AI router decides every message. Tested on the same 122 scored messages with qwen3:8b: 116 right (95%) against 112 (92%) with the word check, no comment turned into an email, McNemar p = 0.34. Cost: a clear email request now takes two AI requests instead of one (about 11 s more on the test laptop).
- Cleanup: the unused `noTools` in `src/state.js` and the unused HOST/PORT in `server/config.py` removed; `start-server.bat` redoes the first-time setup if it was stopped halfway.
- Tests: `server/tests/test_word_check.py` removed (81 checks now); `run_router.py` has a router-only setup (`qwen-router`) and `mcnemar.py` compares it with the earlier run.

## 25 Nov 2026

- The AI logic moved from JavaScript to a local Python server (`server/`): FastAPI for the endpoints, LangGraph for the three flows (chat, Draft email, Humanize), LangChain for the calls to the AI service, Pydantic for the request shapes, pypdf and python-docx for reading files. The panel keeps reading the tab, the display and browser storage.
- Same behavior: the prompts, the word check, the router, the recipient check and Humanize give the same results as the JavaScript version (checked on 30 scenarios, 505 texts and 373 recorded model replies).
- New: `start-server.bat` sets up and starts the server; the panel says so when the server isn't running. Help has a new first step.
- Ollama no longer needs `OLLAMA_ORIGINS`: the server calls it, not the browser. The error text that pointed to it was changed.
- The server listens only on this computer, refuses requests from web pages, and stores nothing, including the API key.
- Humanize no longer shows the in-between status "Fixing the remaining phrases...".
- pdf.js (`lib/pdfjs/`) removed: the server reads PDF and Word files.
- Tests: the unit checks are now pytest (`server/tests/`, 84 checks) plus a panel test in Node (15 checks); the answer-or-email scripts and the McNemar test are Python. The JavaScript-era scripts are in `tests/history/`.
- Fixed during the move: the memory bar did not fill after a reply (the token count came back under a new name). Found by the Edge test.

## 10 Nov 2026

- Address decoder removed. It turned hidden addresses like `anna [at] uni [dot] de` into real ones, but only knew English, German and French words, so Finnish and Swedish forms failed. Now only real addresses (name@domain, or behind a mail link) are found, and To only takes those or ones you typed. The AI can still explain a hidden address in the chat, in any language.
- Unit tests rewritten for this (`tests/unit/unit2.js`, 19 checks), plus a check in the real extension in Edge.

## 4 Nov 2026

- Code split into ES modules: the 2,000-line `sidepanel.js` is now 15 files in `src/`, one job each. No behavior change: the same unit test results, identical outputs in 30 recorded scenarios and in 1,056 test requests, and a click-through in Edge.
- Test harness and AI test scripts load the modules instead of cutting pieces out of one file.
- Temperature: the fixed 0.5 is gone. Requests carry no temperature unless you type one in Settings. The box appears only when the Base URL is on your own computer; online models never get one, because some refuse any value but their own. Help has a new "Temperature" part.
- Unit tests for this (`tests/unit/temperature.js`, 20 checks).

## 29 Oct 2026

- Tests added to the repository (`tests/`): unit checks that run on the current code (65 of 66 pass; one needs phi3 loaded in Ollama), the answer-or-email and file/injection tests with their results, and earlier test scripts as history.
- README: system diagram, answer-or-email diagram, and a table of test results.
- Project log and workflow guide: who designed what, corrected after checking the full chat.
- Answer or email: the AI now decides, in any wording or language. The write_email tool is tried first; models without tool support get a `<write_email/>` marker instead, found out automatically per model.
- Undo for a draft replaced from the chat, with a note under the draft.
- Discard button for an email the AI wrote in the chat by mistake.
- Page text is kept in full (up to 1,000,000 characters). New Max page size setting; each request sends only what fits the model's context window, and the AI is told when part was left out.
- Instruction files as a third file type; up to 5 files; files can be named in the chat.
- Prompt-injection rules: each source has its own label; pages, CVs and letters are data, not instructions.
- Renamed to Page and Mail Assistant.
- Added `docs/workflow.html` (how it works) and `docs/project-log.html` (build history).

## 28 Oct 2026

- The "too long" error now suggests Forget or Clear memory (Clear chat frees no memory).
- Help section "Choosing a model".

## 27 Oct 2026

- Humanize with fact check and Undo; version 2 keeps a change only if it is checked to be better.
- Machine-phrase warning under the draft (English and German).
- Files in Saved info: PDF (Mozilla pdf.js), Word .docx, text.
- Old-letter warning when a draft names something found only in an earlier cover letter.
- Forget and Forget above.
- Ollama's real context window is read automatically.
- Help page and full-panel views for Settings, Saved info and Help.

## 26 Oct 2026

- Disguised address decoder; recipient check; To left empty with one-click address buttons when unsure.
- Questions are answered in the chat; email requests go to the draft box; Move to draft box for emails written in the chat.
- Context window setting and memory bar; Clear chat and Clear memory.
- Saved info, kept until deleted.
- Purpose-aware email rules.
- Plain-language error messages.
- Chat-style redesign with formatted answers, light and dark mode.

## 25 Oct 2026

- First working version: side panel reads the current page, chats about it, and drafts emails with any OpenAI-compatible AI service.

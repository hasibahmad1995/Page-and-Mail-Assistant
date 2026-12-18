# Tests

The AI logic is in the Python server (`server/`); its unit tests are in `server/tests/` and run with pytest. The panel's own logic is tested in Node.js: `harness.js` joins the extension's modules in `src/` into one script and runs it with fake browser parts. Tests marked "AI" need [Ollama](https://ollama.com) running locally with `qwen3:8b` and/or `phi3`.

Every test's step-by-step procedure, calculations and item-by-item results are in `docs/project-log.html`.

## Current code

| Where | What it checks | AI? | Run (from the project folder) |
|---|---|---|---|
| `server/tests/` | Finding real addresses, the recipient check, reading emails from replies, Humanize steps, fact check, greeting and sign-off, old-letter warning, the prompt parts, when the temperature and API key are sent, error texts, reading PDF and Word files, every endpoint and LangGraph flow with a fake model, refusing web pages | no* | `server\.venv\Scripts\python -m pytest server` |
| `unit/panel.js` | Forget and Forget above, what a request to the server carries, the server-not-running notice, the memory bar | no | `node tests/unit/panel.js` |
| `answer-or-email-v2/` | 125 messages (requests, questions, comments, typos, 5 languages, with and without a draft): does each end in the draft box or as an answer? | yes | `server\.venv\Scripts\python tests\answer-or-email-v2\run_router.py qwen-tools` (also `qwen-marker`, `phi3`, `qwen-router`); `summarize.py results\replies-qwen-tools.jsonl`; `mcnemar.py` |

\* One check reads the window size from Ollama and only passes while `phi3` is loaded there (`-m "not needs_ollama"` leaves it out).

The results in `answer-or-email-v2/results/` were made on 29 Oct with the JavaScript version; `cases.json` holds the same messages for the Python runner. Those runs still had the word check in front of the router; `replies-qwen-router.jsonl` (29 Nov) is the router alone, after the word check was removed.

## History

Scripts from earlier versions, kept as evidence for the decisions in the project log. They ran against the code of their day and mostly do not run against the current code.

| Folder | Test | Date |
|---|---|---|
| `history/addresses/` | Disguised addresses: 40-run bot test and 64-run phi3 test | 26 Oct |
| `history/answer-or-email-v1/` | Four ways to separate questions from email requests; 30 new sentences; strict vs soft instruction; end-to-end check | 26–27 Oct |
| `history/sign-off/` | phi3 signing emails as the recipient, and the cause search | 27 Oct |
| `history/humanize/` | Humanize pressed 3 times in a row: old, in-between and new version | 27 Oct |
| `history/page-study/` | Can a small model pick the important parts of a page? 25 short and 10 long pages, 2,000+ blind-graded answers, bootstrap and McNemar statistics | 28 Oct |
| `history/answer-or-email-v2-js/` | The JavaScript scripts that made the 29 Oct results (router run, summary, McNemar) | 29 Oct |
| `history/email-agent-eval/` | The email agent's tests: research runs, judge tests, step 1 runs (project log appendix H). 19 MB, on this laptop only, not in git | 5–11 Dec |
| `history/subject-check/` | Do the email agent's subjects hold numbers the user never gave? 148 saved subjects, no AI calls. Run with the folder of the step 1 records | 16 Dec |
| `history/subject-writer/` | The new subject writer on 58 saved step 1 emails: new subject next to the agent's own, numbers and new words flagged (`subject_writer_test.py full`) | 17 Dec |
| `history/question-cap/` | Does the cap of 3 questions per round cut needed facts, and does the agent over-ask without it (real agent and question judge, 7 requests x 2 runs, before and after; `question_cap_test.py before|after full`) | 18 Dec |
| `history/draft-typed/` | Review finding 5: does a sentence the user typed in the draft survive a change request (real agent, with and without the fix; `draft_typed_test.py full`), and does the subject writer keep an old subject (`subject_keep_test.py`) | 17 Dec |
| `history/judge-form-answers/` | Review finding 4: does the proof judge understand a form answer? Setups A to E (`bug4_test.py full AB`, `C`, `D`, `E`) and the AI rewrite test (`rewrite_test.py full`); every ruling in the `.jsonl` files | 16 Dec |
| `history/files-and-injection/` | Instruction files followed, hidden text in CV and page ignored, named files used, chat beats instruction files (JavaScript version) | 29 Oct |
| `history/python-move/` | Parity check for the move to Python: the last JavaScript version (commit eaa81d8) and the Python server on the same 30 scenarios, 505 texts, 250 word checks and 373 recorded replies. Run: `server\.venv\Scripts\python tests\history\python-move\parity.py` (needs Node.js and git) | 25 Nov |

`history/page-study/results/` holds the grades and the statistics reports. The raw answers and picks (about 2.5 MB) are not included.

## Sample files

`files/` holds test documents (a CV, a two-column CV, an old cover letter).

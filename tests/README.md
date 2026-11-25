# Tests

All tests run in Node.js (v18 or newer) outside the browser. `harness.js` joins the extension's real modules in `src/` into one script and runs it with fake browser parts, so the tests call the extension's own functions. Tests marked "AI" need [Ollama](https://ollama.com) running locally with `qwen3:8b` and/or `phi3`.

Every test's step-by-step procedure, calculations and item-by-item results are in `docs/project-log.html`.

## Current code

| Folder | What it checks | AI? | Run |
|---|---|---|---|
| `unit/` | Finding real addresses, email extraction, recipient check, answer-or-email word check, Humanize helpers, fact check, .docx reading, old-letter warning, when the temperature is sent | no* | `node unit/unit2.js`, `unit3.js`, `frame.js`, `leak.js`, `temperature.js` |
| `answer-or-email-v2/` | 125 messages (requests, questions, comments, typos, 5 languages, with and without a draft): does each end in the draft box or as an answer? | yes | `node answer-or-email-v2/test-router.js qwen-tools` (also `qwen-marker`, `phi3`); `node summarize.js results/replies-qwen-tools.jsonl`; `node mcnemar.js` |
| `files-and-injection/` | Instruction files followed, hidden text in CV and page ignored, named files used, chat beats instruction files | yes | `node files-and-injection/test-files.js qwen3:8b` |

\* One check in `unit3.js` reads the window size from Ollama and only passes while `phi3` is loaded there.

Results of the last runs are in each folder's `results/`.

## History

Scripts from earlier versions, kept as evidence for the decisions in the project log. They ran against the code of their day and mostly do not run against the current code.

| Folder | Test | Date |
|---|---|---|
| `history/addresses/` | Disguised addresses: 40-run bot test and 64-run phi3 test | 26 Oct |
| `history/answer-or-email-v1/` | Four ways to separate questions from email requests; 30 new sentences; strict vs soft instruction; end-to-end check | 26–27 Oct |
| `history/sign-off/` | phi3 signing emails as the recipient, and the cause search | 27 Oct |
| `history/humanize/` | Humanize pressed 3 times in a row: old, in-between and new version | 27 Oct |
| `history/page-study/` | Can a small model pick the important parts of a page? 25 short and 10 long pages, 2,000+ blind-graded answers, bootstrap and McNemar statistics | 28 Oct |

`history/page-study/results/` holds the grades and the statistics reports. The raw answers and picks (about 2.5 MB) are not included.

## Sample files

`files/` holds made-up test documents (a CV, a two-column CV, an old cover letter). They contain no real personal data.

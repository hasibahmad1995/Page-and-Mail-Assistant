# Research agent (test, kept apart from the app)

Goal: an agent that searches the web for how a kind of email should sound, and keeps only rules backed by real
quotes from 2+ sites. If it works, it goes into the cloud mode and replaces Humanize's fixed word lists.

## Stage 1: search, fetch, checks (done 30 Nov 2026)

| File | What it does |
|---|---|
| `agent/search.py` | Tavily first. Out of credits (HTTP 432/433): Tavily is paused until the 1st of next month and SearXNG is used. SearXNG also down: stops with a message that names each failure. |
| `agent/fetch.py` | Reads one page and keeps the main text. Obeys robots.txt, also on redirects. |
| `agent/limits.py` | Keeps SearXNG searches at least 2 seconds apart. |
| `agent/checks.py` | Quote is on the page; a rule has quotes from 2+ different sites; the guide has the right shape. |
| `smoke.py` | One live search (1 Tavily credit) and one page fetch. |

## Setup

```
py -3.14 -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt
.venv/Scripts/python -m pytest -q          # offline, fake internet, no credits used
```

Keys go in `research/.env` (`TAVILY_API_KEY`, `OPENROUTER_API_KEY`). Git ignores the file; never paste keys in chat.
`data/` (git-ignored) holds the "Tavily paused until" date.

## Future work

- **Reliability checks** (left out of the app on 2 Dec 2026; the app keeps security checks only): the code here
  that labels who wrote each page (trusted kinds, 2-of-3 vote), checks that each quote is on its page, and keeps a
  rule only when 2+ trusted pages with different content back it (`agent/labels.py`, `agent/checks.py`). The app's
  research is in `server/research/`.
- **Example emails** (removed 2 Dec 2026): find 2 or 3 real example emails per kind, keep only ones that pass the
  tone rules and come from different sites, and let the writer copy the pattern, not the sentences. Removed because
  5 of 6 kept examples came from one site and nothing checked their tone.

The full story of the research agent (problems, fixes, numbers) is in `docs/project-log.html`, chapter 21f.

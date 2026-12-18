# Progress

What is done and what is not, in short. The full story (problems, fixes, numbers) is in `docs/project-log.html`.
Last updated: 17 Dec 2026.

## Done

**The app (free side)**
- Side panel in Edge/Chrome: chat about the open web page, write and change emails, a draft box with Undo.
- Works with any OpenAI-compatible model the user sets up in Settings (local Ollama or online).
- Recipient checks, CV and other files as context, Humanize (old version, uses word lists).
- AI logic in a local Python server (FastAPI, LangGraph, LangChain), 182 tests.

**Web advice (built 2-3 Dec, not yet behind a switch)**
- The AI names the kind of email and looks it up in a saved guide (SQLite database on this PC, reused for 90 days).
- A new kind is researched on the web: questions, a search loop the model controls, advice per page, merge, duplicates removed.
- Thinking off on OpenRouter and a 16,000-token limit: a research run went from 203-483 s to 16-17 s.
- The panel shows the tips and their sources. If research fails, the email is still written, with a note.
- Humanize researches "natural writing" once and reuses it.

**Paid mode, step 1 (built 3 Dec)**
- A "Paid mode" checkbox in Settings, off by default. Off: the app works as before (no web research, the old
  Humanize, the user's own model). On: the app's own model (DeepSeek via OpenRouter, key in `server/.env`), the
  user's key is not even sent, web advice, the new Humanize, and questions before writing.
- Before writing, one AI call checks which facts about the user are missing and asks up to 3 questions in the
  chat, with a "Just write it" button. At most 2 rounds, then it writes.
- A paid-only writer rule: facts about the user come only from the user, never from the web page.
- Two models: DeepSeek for the router, page answers, web research and Humanize; GLM 5.3 Flash for the email agent
  (the check for missing facts and the email). GLM cannot turn thinking off, so the check leaves it on.
- A fact plan before writing: every fact the email will use, marked (user) or (page), plus questions for what is
  missing. The writer may use only the listed facts, with no [placeholders]. With web advice, the web advice is the
  only guide on how to write (our old guides are the backup when research fails).
- Both sides: the prompt no longer asks for "a concrete fact in every paragraph" or for contact details the saved
  info does not have (these pushed the model to invent).
- Tests: 204 server tests and 21 panel tests pass. Live: 6 runs with DeepSeek, then 3 rounds of 5 paid and 5 free
  runs with GLM.

**Paid mode, facts and security (built 3 Dec)**
- Facts about the user come only from the user (chat, saved info, files). The web page is context and the web
  advice is a guide, never facts. The fact plan lists only the user's facts, each with the user's exact words;
  code keeps a fact only if it finds those words.
- Claim check after writing: an AI lists each claim about the user or a talk with the user's words that support
  it, code checks the words, a second focused look clears false alarms, the writer rewrites once, and code removes
  any sentence still unsupported. The status line says what was rewritten or removed.
- Guard before anything runs: the user's own words are checked for harmful requests (refused), and the page, CV
  and cover letters for hidden instructions to the AI (cut out by code). Model: OpenAI's gpt-oss-safeguard, the
  main model as backup. Live: 8/8 harmful refused, 8/8 normal passed, 8/8 injections cut, 8/8 clean pages kept.
- Usage terms under Paid mode with an "I agree" box; the server refuses paid requests without the current version.
- Tests: 228 server tests and 23 panel tests pass.

**Records**
- Project log chapter 21g, PDF rebuilt (66 pages).

**Paid mode, the email agent (built 6-11 Dec, committed 15 Dec on the branch `paid-email-agent`, not merged)**
- One agent asks, writes and proves each sentence with the user's exact words; code checks the words, and a second
  model (Claude Haiku) judges the meaning. It asks only for missing facts, in a form with Skip. Details, test
  results, errors and fixes: project log chapters 21h-21k, 22a, 22b and Appendix H (PDF rebuilt, 84 pages).
- Tests: 258 server tests and 30 panel tests pass.

**Review of the email agent (15 Dec)**
- A code review (reading only) found 10 problems: 5 important, 5 small. List and status: project log chapter 21l.
- Fixed: the Draft button lost the "Not asked..." note next to its questions. A new test covers it.
- Fixed: in paid mode, a Draft button run with no email put the agent's text in the draft box as an "unexpected
  layout" (free mode's path). Now the draft stays and the text is shown as a notice. Free mode is unchanged.
- 259 server tests and 30 panel tests pass (1 more needs phi3 loaded in Ollama).
- Free check of 148 subjects from earlier tests (16 Dec, no AI calls): no made-up number found. Not yet checked
  with web advice, where the agent may get no subject advice at all.
- Test of finding 4 (16 Dec, judge only, 84 calls, $0.0093): giving the judge the question stops it removing
  true short answers like "yes" (17/17 kept vs 19/22), but then it passes every false sentence (0/14 caught vs
  5/16). Not adopted. The judge checks only "says more", not "says something different".
- Setup C (16 Dec, 42 calls, $0.0058): question plus "read both, interpret, then check", with a written meaning
  first. Kept 19/19 true, caught 2/16 false (A: 5/16). Not adopted. The judge mostly copied the email sentence
  into the meaning instead of reading the answer.
- Setup D (16 Dec, 42 calls, $0.0045): the question inside the user's message, so the proof holds it. Kept 22/22
  true, caught 0/17 false. Not adopted. Across A-D the judge never reliably catches a sentence that says the
  opposite of its proof; it only checks for added facts.
- Setup E (16 Dec, Hasib's idea, 42 calls, $0.0045): an AI step rewrites each question + answer into one plain
  sentence before the email exists; the rewrite is the proof. Step 1, with perfect rewrites by hand: kept 17/17
  true, caught 9/18 false, 26/35 in all (A: 24/38). Passes the rule. Still misses "I was at your open day"
  against "I did not go".
- Step 2 (16 Dec, 42 calls, $0.0020): the AI (Haiku) rewrote all 14 question + answer pairs right in meaning,
  3 runs each, no made-up fact. So finding 4 gets setup E. Not built yet. Still open: the judge misses some
  plain opposites.
- The subject is now written after the body (17 Dec, Hasib's idea, review finding 3): the agent hands in only the
  body; once it is final, one cheap call (Haiku) writes the subject from the body, the page and the latest message.
  A number not in the user's words or the page gets a note. Live on 58 saved emails ($0.0040): 0 made-up numbers
  or facts. 268 server tests and 30 panel tests pass. Project log chapter 21m.
- The sentences the user typed in the draft box now count as their words (17 Dec, review finding 5). The panel
  remembers the AI's text in the box and sends it; the other sentences are the user's. Live: the typed sentence
  was kept 2 of 2 times with the fix, 0 of 2 without ($0.0056). 272 server tests and 36 panel tests pass.
  Project log chapter 21n.
- Found on the way: the subject writer rewrote an old subject it should have kept (3 of 3). Keep is now a yes or
  no that code enforces, plus a rule: a request about tone or length keeps the subject, and when unsure it is kept
  (Hasib's decision). Live: 9 of 9 right, 0 of 3 kept for "make it a bit more friendly" before the rule.
- The Clear draft button starts a fresh email (18 Dec): it also closes open question forms and resets the question
  count. It is now called "New email", with a tooltip that says the chat stays. 42 panel tests pass. Project log
  chapters 21p and 21s.
- The design notes were taken out of git again (decided 3 Nov) and added to `.gitignore`.
- Records: project log chapter 21l and 3 new rows in 22a, PDF rebuilt (88 pages); CHANGELOG entry for 15 Dec.

## Not done (in order)

0. **Finish the branch `paid-email-agent`:** fix review findings 8 to 10 (finding 6 checked on 18 Dec: not worth
   fixing, project log chapter 21p; finding 7 fixed, chapter 21r). Later: Hasib's review form after the email is written (chapter 21p).
   The cap of 3 questions is gone (18 Dec, chapter 21q); open: the question judge drops facts the recipient
   needs (8 of 28 in the test).
   Finding 4 (form answers lose their question) is parked: tested design and build steps in project log
   chapter 21l, "Parked for later"; test scripts and results in `tests/history/judge-form-answers/`. Then merge into `main` and add CI (the tests run
   on every push). Delete the branch `backup-before-design-notes-fix` once the merge is done.
1. **Paid mode, open problems from the live test:**
   - The claim check does not catch subtle claims yet. An 80-email test (old vs new pipeline, judged 3 times by
     Claude Haiku, a model independent of the writer and the checker): made-up user facts with no experience
     given 3/20 → 0/20, with experience given 6/20 → 5/20 (no improvement); small made-up interview details still
     in most emails (13/20 → 12/20 and 18/20 → 16/20). What is missed: the user's real experience stretched to
     the job's duties ("my work taught me how much value comes from making results clear to non-technical
     colleagues") and small talk details ("the questions you are trying to answer with it"). The checker does not
     list these sentences, so code never checks them. Next idea: a stronger checker model. Cost of the checks:
     about +6 s (experience given) to +15 s (none given) per email. Over-removal: 39 of 40 emails kept every fact
     the user gave.
   - Rejecting a request when the page has no useful context or no address, and warning when a claim does not
     match the CV (rules 5 and 6): not built, on hold.
   - The questions vary a lot from run to run (0 to 3 questions for the same request), and sometimes break their
     own rules (asked for contact details; asked about the date again). Once a question came back as garbage text.
   - The Edge test of the panel (the checkbox, the questions, Just write it) is not done yet.
2. **Security gaps** (see the table below), at least the ones needed before the cloud.
3. **Edge test** of the panel, both sides.
4. **Standalone repo** for the email agent.
5. **Cloud:** the server and the guide database move from this PC to the cloud. This needs sign-in for users, because the server is no longer only on this PC.
6. **Rate limits** and a spending cap per user.
7. **Cover letter button (paid side).** The same agent: research cover-letter tips, collect context (CV, job page, questions if something is missing), write the letter, make a PDF.
8. **Compare old and new Humanize.**
9. **Future work:** reliability checks for web sources, example emails, model routing by task.

## Security check

No app can be made fully safe against prompt injection: OWASP and current research say it is not solved. The
standard is layers, so that one failure does not lead to harm.

| Layer (industry practice) | Built? | In our app |
|---|---|---|
| Mark untrusted text as data ("spotlighting") | Yes, weak alone | Web page, files and web results are fenced and labelled as data; fake closing tags are removed. Hidden-text test: ignored 6/6 (page), 5/6 (CV). The "ignore instructions" part is only a prompt rule: published adaptive attacks get past spotlighting over 95% of the time (project log chapter 21o). |
| Keep untrusted text away from the writer | Yes | The writer gets only the tips, never the research pages. |
| Least privilege for the agents | Yes | The search agent's only tool is search, and it gets no private data. The email agent has the user's data but cannot send anything. So neither has all three parts of the "lethal trifecta" (private data, untrusted text, a way out). |
| Safe web fetching | Yes | https only, public addresses only (no home or company network), Google Safe Browsing, robots.txt, 2 MB, checked redirects, timeouts. |
| Safe output in the panel | Yes | Model text is never inserted as HTML; only https links are shown. |
| A person approves actions | Yes | The app never sends email; the user does. Recipient checks and Undo. |
| Limits against runaway use | Partly | Search, page and token limits. No limit per user yet. |
| Server access | Yes (local only) | Listens only on this PC and answers only the extension. Must change for the cloud. |
| Secrets | Yes | Keys only in `server/.env`, never printed, not in git. |
| Prompt-injection classifier | Yes (paid) | gpt-oss-safeguard with a written policy checks the page, CV and cover letters; found instructions are cut out by code. Live: 8/8 cut, 8/8 clean kept (a small, self-made set). It is a policy-following model, not a small trained classifier like Prompt Guard (that one needs a gated download). **Gap:** it never checks the web research pages or the tips made from them (chapter 21o). |
| Harmful-content check on the request | Yes (paid) | The same model with a harm policy checks the user's own words; harmful requests are refused. Live: 8/8 refused, 8/8 normal passed. Llama Guard 4 was tested and failed (called phishing "safe"). |
| Harmful-content check on output | **No** | The output is checked for made-up facts, not for harmful content. |
| Made-up facts about the user | Partly (paid) | Fact plan + claim check enforced by code; misses subtle claims (see above). |
| Attack logging and monitoring | **No** | Only basic logs. |
| Red-team test set | **No** | Only small tests; no set of adaptive attacks. |
| Usage terms | Yes (paid) | Shown under Paid mode with "I agree"; the server refuses paid requests without the current version. |
| Sign-in, rate limits, privacy policy | **No** | Needed for the cloud and paid side. The terms say where data goes, but there is no full privacy policy. |
| Dependency scan | **No** | For example `pip-audit`. |

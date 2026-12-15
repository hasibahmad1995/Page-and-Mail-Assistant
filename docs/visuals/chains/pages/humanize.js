const P = [];

P.push(`<h1>Call chain: Humanize</h1>
${say("What happens when you press Humanize: five steps that make the email sound less machine-written without changing its facts.")}
<div class="box rows">
  ${kv('Starts', 'you press Humanize')}
  ${kv('Ends', 'the new draft, a note and Undo')}
</div>
${tree(`humanizeDraft()                     send.js:88
└─ post("/humanize", requestContext(convo, before))
    ─▶ humanize(req, request)          main.py:72
       ├─ humanize_start(req)          graph.py:208
       └─ humanize_flow.ainvoke(state)
           ├─ rewrite(state)           graph.py:152
           │   ├─ humanize_messages, call_llm
           │   ├─ keep_frame, fact_report, phrase_count
           ├─ safe_fix_step → safe_fixes(body)
           ├─ fix_sentence_step → fix_sentences(...)
           │   ├─ sentences_of, call_llm, good_sentence
           ├─ plain_swap_step → plain_swaps(text)
           └─ report(state)            graph.py:181
humanizeDraft() again → showDraft() → showFactNote(report)`)}
<p class="r soft" style="margin-top:6px">Example: an English draft with "I am thrilled to" and "pivotal" in it.</p>`);

P.push(`<h1>1. humanizeDraft()</h1>
${say("This sends the draft exactly as it is in the boxes now, with your own edits.")}
${fn('async function humanizeDraft()', 'send.js:88', `
  ${kv('async', 'yes')}
  ${kv('variables', '<span class="m">convo</span>; <span class="m">before</span> = draftParts(): the boxes as they are now; <span class="m">r</span> = the reply')}
  ${kv('awaits', '<span class="m">post("/humanize", requestContext(convo, before))</span>')}
  ${kv('note', 'requestContext\'s second parameter <span class="m">draft</span> is used here: the boxes, with your hand edits, not convo.draft')}
  ${kv('returns', 'nothing')}`)}
${pass('HTTP POST /humanize → HumanizeRequest')}
${nx('humanize(req, request)')}`);

P.push(`<h1>2. humanize(), humanize_start()</h1>
${say("The server notes the draft's language and collects every source a number or link may come from.")}
${fn('async def humanize(req: HumanizeRequest, request: Request)', 'main.py:72', `
  ${kv('variables', '<span class="m">s</span> = the final state')}
  ${kv('awaits', '<span class="m">humanize_flow.ainvoke(humanize_start(req))</span>')}
  ${kv('returns', '<span class="m">HumanizeReply(**s["result"], ollama_ctx=...)</span>: ** spreads the dict into named arguments')}`)}
${fn('def humanize_start(ctx)', 'graph.py:208', `
  ${kv('async', 'no')}
  ${kv('variables', '<span class="m">before</span> = {"to", "subject", "body"} from ctx.draft')}
  ${kv('calls', 'lang_of(body) → "en"; fact_sources(ctx) → page + saved info + files + your messages, one text')}
  ${kv('returns', '<span class="m">{"ctx", "before", "lang": "en", "sources"}</span>: the start state')}`)}`);

P.push(`<h1>3. rewrite(state)</h1>
${say("The AI rewrites the whole email. The new version is kept only if it has fewer stiff phrases, the same language, and the same facts.")}
${fn('async def rewrite(state: HumanizeState)', 'graph.py:152', `
  ${kv('async', 'yes')}
  ${kv('variables', '<span class="m">r</span> = the AI result; <span class="m">email</span> = taken out of it; <span class="m">out</span> = the old subject and body (the default); <span class="m">cand</span> = the AI\'s version; <span class="m">rep</span> = its fact report')}
  ${kv('awaits', '<span class="m">call_llm(settings, humanize_messages(ctx, before))</span>')}
  ${kv('calls', 'extract_email or plain_email; lang_of; keep_frame(old body, new body) → body with your greeting and sign-off; fact_report(before, cand, sources) → {dropped, added}; phrase_count(text) → a number')}
  ${kv('returns', '<span class="m">{"subject", "body"}</span>: cand if it passed every check, else out')}`)}`);

P.push(`<h1>4. safe_fixes, fix_sentences</h1>
${say("First the code fixes what it can alone. Then each sentence that still sounds stiff goes to the AI by itself, and each new sentence is checked.")}
${fn('def safe_fixes(body)', 'humanize.py:108', `
  ${kv('async', 'no')}
  ${kv('variables', '<span class="m">out</span> = the body, changed by each of the 6 patterns')}
  ${kv('returns', 'the new body (a string)')}`)}
${fn('async def fix_sentences(settings, body, lang)', 'humanize.py:249', `
  ${kv('async', 'yes: it calls the AI')}
  ${kv('variables', '<span class="m">flagged</span> = sentences with a flagged phrase, from sentences_of(body) → [{"start", "text"}]<br><span class="m">fixed</span> = {number: new sentence}; <span class="m">todo</span>, <span class="m">ask</span> = the numbered list; <span class="m">reply</span>; <span class="m">answers</span>; <span class="m">cand</span>; <span class="m">out</span>')}
  ${kv('calls', 'call_llm (up to 2 times); good_sentence(old, new, lang) → True or False for each answer')}
  ${kv('returns', 'the body with the accepted sentences put in, from the end backwards so positions stay right')}`)}`);

P.push(`<h1>5. plain_swaps, report</h1>
${say("Stiff words still left are swapped for plain ones. Then the server compares before and after and writes a short report.")}
${fn('def plain_swaps(text)', 'humanize.py:205', `
  ${kv('variables', '<span class="m">out</span>; <span class="m">swap</span> = a small function for each match')}
  ${kv('returns', '"I am thrilled to" → "I would like to"')}`)}
${fn('async def report(state)', 'graph.py:181', `
  ${kv('variables', '<span class="m">before</span>; <span class="m">after</span> = {to: before["to"], subject, body}; <span class="m">rep</span>')}
  ${kv('calls', 'fact_report(before, after, sources); phrase_count before and after')}
  ${kv('returns', '<span class="m">{"result": {"changed": True, "draft": after, "report": {"dropped": [], "added": [], "phrases": [2, 0]}}}</span>')}`)}
${pass('JSON back: {"changed": true, "draft": {...}, "report": {...}}')}
${nx('back in humanizeDraft()')}`);

P.push(`<h1>6. Back in humanizeDraft()</h1>
${say("The panel shows the new draft, keeps the old one for Undo, and shows the report.")}
<div class="chain">
  <div class="r">r.changed is true</div>
  ${pass('')}
  <div class="r"><span class="m">convo.draft = r.draft</span><br><span class="m">convo.undo = { draft: before, result: r.draft, report: r.report }</span> <span class="m soft">send.js:103-104</span></div>
  ${pass('')}
  <div class="r">showDraft() → convo.undo.report exists → showFactNote(report) <span class="m soft">draft.js:41, 109</span></div>
</div>
${fn('function showFactNote(report)', 'draft.js:109', `
  ${kv('variables', '<span class="m">parts</span> = the ⚠ lines (none here); <span class="m">p</span> = [2, 0]; <span class="m">count</span> = " Machine-sounding phrases: 2 → 0."')}
  ${kv('shows', '"Humanized. Machine-sounding phrases: 2 → 0. All numbers, links and addresses are kept." and Undo')}`)}`);

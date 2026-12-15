const P = [];

P.push(`<h1>Call chain: Draft email</h1>
${say("What happens when you press Draft email, from the click to the finished email in the box.")}
<div class="box rows">
  ${kv('Starts', 'you press Draft email')}
  ${kv('Ends', 'the email is in the draft box')}
</div>
${tree(`draftEmail()                         send.js:60
└─ post("/draft", requestContext(convo))
     ─▶ draft(req, request)            main.py:65
        └─ draft_flow.ainvoke({"ctx": req})
            ├─ draft_write(state)       graph.py:104
            │   ├─ build_messages(ctx)
            │   └─ call_llm(settings, msgs)
            ├─ draft_read(state)        graph.py:110
            │   └─ extract_email(reply) email_parse.py:23
            └─ draft_check(state)       graph.py:119
                └─ checked_draft(...)   email_parse.py:73
draftEmail() again
├─ replaceDraft(convo, r.draft)        draft.js:153
├─ recordUsage(...)
└─ showDraft()                         draft.js:30`)}
<p class="r soft" style="margin-top:6px">Example: the same tab as in Send; no draft yet.</p>`);

P.push(`<h1>1. draftEmail()</h1>
${say("This sends the same bundle as a chat message, but asks the server for an email instead of an answer.")}
${fn('async function draftEmail()', 'send.js:60', `
  ${kv('async', 'yes')}
  ${kv('parameters', 'none (the click event is ignored)')}
  ${kv('variables', '<span class="m">convo</span> = state.convo<br><span class="m">r</span> = the reply')}
  ${kv('awaits', '<span class="m">post("/draft", requestContext(convo))</span>: the same request object as in Send, without text')}
  ${kv('returns', 'nothing')}`)}
${pass('HTTP POST /draft; FastAPI makes a Context from the JSON')}
${nx('draft(req, request)')}`);

P.push(`<h1>2. draft(req, request)</h1>
${say("The server's part for Draft email. It runs three steps in a row: write, read, check.")}
${fn('async def draft(req: Context, request: Request)', 'main.py:65', `
  ${kv('async', 'yes')}
  ${kv('parameters', '<span class="m">req</span> = the Context; <span class="m">request</span> = the raw request')}
  ${kv('variables', '<span class="m">s</span> = the final state')}
  ${kv('awaits', '<span class="m">draft_flow.ainvoke({"ctx": req})</span> → s<br>then ollama_context(req)')}
  ${kv('returns', '<span class="m">DraftReply(draft=s["draft"], layout=s["layout"], usage=..., ollama_ctx=...)</span>')}`)}
${pass('the graph: three nodes in a row, no choices')}
${nx('draft_write(state)')}`);

P.push(`<h1>3. draft_write(state)</h1>
${say("The AI gets the email rules and the line “Write the email now”, and writes the email.")}
${fn('async def draft_write(state: DraftState)', 'graph.py:104', `
  ${kv('async', 'yes')}
  ${kv('variables', '<span class="m">msgs</span> = build_messages(ctx) + [{"role": "user", "content": DRAFT_INSTRUCTION}]<br>build_messages without mode → "email": the email rules and the cover letters are in<br><span class="m">r</span> = the call_llm result')}
  ${kv('awaits', '<span class="m">llm.call_llm(ctx.settings, msgs)</span>: no tools')}
  ${kv('returns', '<span class="m">{"reply": "&lt;email&gt;\\nTo: jobs@acme.fi\\nSubject: ...", "usage": {...}}</span>')}`)}
${pass('')}
${nx('draft_read(state)')}`);

P.push(`<h1>4. draft_read(state), extract_email(reply)</h1>
${say("The server splits the AI's email: the To line, the Subject line, and the rest as the body.")}
${fn('def extract_email(reply)', 'email_parse.py:23', `
  ${kv('async', 'no')}
  ${kv('parameter', '<span class="m">reply</span> = the AI\'s whole answer')}
  ${kv('variables', '<span class="m">m</span> = the &lt;email&gt; match; <span class="m">inner</span> = the text between the tags; <span class="m">rest</span> = the text outside; <span class="m">lines</span>; <span class="m">to</span>, <span class="m">subject</span>; <span class="m">i</span> = the line where the body starts; <span class="m">body</span>')}
  ${kv('returns', '<span class="m">{"to": "jobs@acme.fi", "subject": "Application for Data Engineer", "body": "Dear Hiring Team, ...", "rest": ""}</span>, or None')}`)}
${fn('async def draft_read(state)', 'graph.py:110', `
  ${kv('returns', '<span class="m">{"email": that, "layout": "email"}</span>. None → the reply as the body, layout "unexpected"')}`)}`);

P.push(`<h1>5. draft_check, checked_draft</h1>
${say("The address in To must be one found on the page or one you typed. Otherwise it is removed or replaced.")}
${fn('def checked_draft(email, page, messages, draft)', 'email_parse.py:73', `
  ${kv('async', 'no')}
  ${kv('parameters', '<span class="m">email</span> = from step 4; <span class="m">page</span> = ctx.page; <span class="m">messages</span> = the chat; <span class="m">draft</span> = the current draft (empty)')}
  ${kv('variables', '<span class="m">allowed</span> = {"jobs@acme.fi"} + addresses you typed<br><span class="m">typed</span> = your messages joined<br><span class="m">found</span> = addresses in email["to"]<br><span class="m">to</span> = "jobs@acme.fi": allowed, kept')}
  ${kv('returns', '<span class="m">{"to": "jobs@acme.fi", "subject": "Application for ...", "body": "Dear ..."}</span>')}`)}
${pass('draft_check returns {"draft": that}; the graph ends; draft() answers')}
<div class="box r m" style="font-size:.66em">{"draft": {"to": "jobs@acme.fi", "subject": "...", "body": "..."},<br>&nbsp;"layout": "email", "usage": {"promptTokens": 7000}, "ollamaCtx": {...}}</div>`);

P.push(`<h1>6. Back in draftEmail()</h1>
${say("The panel puts the email into the boxes. An older draft is kept for Undo.")}
${fn('function replaceDraft(convo, draft)', 'draft.js:153', `
  ${kv('parameters', '<span class="m">convo</span>; <span class="m">draft</span> = r.draft')}
  ${kv('variables', '<span class="m">before</span> = convo.draft, the old one')}
  ${kv('changes', '<span class="m">convo.draft = draft</span>; <span class="m">convo.undo</span> = null here, because the old body was empty')}`)}
${fn('function showDraft()', 'draft.js:30', `
  ${kv('variables', '<span class="m">d</span> = state.convo.draft; <span class="m">u</span> = state.convo.undo')}
  ${kv('does', 'fills To, Subject, Body; opens the box; renderToPick(); renderChecks()')}`)}
<p class="r" style="margin-top:8px">Then setDraftStatus("Draft ready.") and, finally, setBusy(false).</p>`);

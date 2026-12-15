const P = [];

P.push(`<h1>Call chain: checks under the draft</h1>
${say("While you type the email, the panel checks it for stiff phrases and for names copied from your old cover letters.")}
<div class="box rows">
  ${kv('Starts', 'you type in Body')}
  ${kv('Ends', 'phrase buttons and the ⚠ old-letter line')}
</div>
${tree(`listener: $("draftBody") "input"      sidepanel.js:61
└─ scheduleChecks()                    draft.js:104
    └─ (300 ms later) renderChecks()   draft.js:50
        └─ post("/check", { body, context })
             ─▶ check(req)             main.py:79
                ├─ machine_phrases(body)      humanize.py:77
                └─ letter_leaks(body, ctx)    checks.py:18
renderChecks() again
└─ renderPhrases(r.phrases)            draft.js:70`)}
<p class="r soft" style="margin-top:6px">Example: Body contains "This role is pivotal ..."; one cover letter is saved.</p>`);

P.push(`<h1>1. scheduleChecks(), renderChecks()</h1>
${say("The check waits until you stop typing for 0.3 seconds, then sends the email text to the server.")}
${fn('function scheduleChecks()', 'draft.js:104', `
  ${kv('async', 'no')}
  ${kv('variables', '<span class="m">checkTimer</span>: outside the function')}
  ${kv('does', 'clearTimeout(checkTimer); checkTimer = setTimeout(renderChecks, 300)')}`)}
${fn('async function renderChecks()', 'draft.js:50', `
  ${kv('async', 'yes')}
  ${kv('variables', '<span class="m">token</span> = ++checkToken<br><span class="m">body</span> = the Body text<br><span class="m">letters</span> = true: a cover letter is saved<br><span class="m">r</span> = { phrases: [], leaks: [] } until the reply')}
  ${kv('awaits', '<span class="m">post("/check", { body, context: requestContext(state.convo) })</span><br>context is null when there are no letters')}
  ${kv('returns', 'nothing')}`)}`);

P.push(`<h1>2. check(req)</h1>
${say("The server looks for 43 known stiff phrases and returns each one it finds, with its place in the text.")}
${fn('async def check(req: CheckRequest)', 'main.py:79', `
  ${kv('async', 'yes')}
  ${kv('parameter', '<span class="m">req.body</span> = the text; <span class="m">req.context</span> = the Context or None')}
  ${kv('returns', '<span class="m">CheckReply(phrases=machine_phrases(req.body), leaks=letter_leaks(req.body, req.context) if req.context else [])</span>')}`)}
${fn('def machine_phrases(text)', 'humanize.py:77', `
  ${kv('variables', '<span class="m">found</span> = []; for each of the 43 patterns: <span class="m">m</span> = its first match; <span class="m">lead</span> = where its first word starts')}
  ${kv('returns', '<span class="m">[{"text": "pivotal", "index": 13}]</span>, sorted by place in the text')}`)}`);

P.push(`<h1>3. letter_leaks(body, ctx)</h1>
${say("The server looks for names and codes that come only from your old cover letters and now appear in the new email.")}
${fn('def letter_leaks(body, ctx)', 'checks.py:18', `
  ${kv('async', 'no')}
  ${kv('variables', '<span class="m">letters</span> = the cover letters<br><span class="m">others</span> = page + saved info + CV + instructions + your messages, lower case<br><span class="m">body_facts</span> = hard_facts(body)<br><span class="m">found</span> = the result; <span class="m">names</span>; <span class="m">g</span> = the greeting match')}
  ${kv('returns', 'a list of names and codes, e.g. <span class="m">["Siemens Energy"]</span>, or []')}`)}
${pass('JSON back: {"phrases": [{"text": "pivotal", "index": 13}], "leaks": []}')}
${nx('back in renderChecks()')}`);

P.push(`<h1>4. Back in renderChecks()</h1>
${say("The panel shows one button per phrase, and a warning line for copied names.")}
<div class="chain">
  <div class="r"><span class="m">if (token !== checkToken) return;</span> a newer check started: drop this one</div>
  ${pass('')}
  <div class="r">renderPhrases(r.phrases)</div>
  ${pass('')}
  <div class="r">letterNote = "⚠ Only in your old cover letters: ..." or empty</div>
</div>
${fn('function renderPhrases(found)', 'draft.js:70', `
  ${kv('parameter', '<span class="m">found</span> = [{ text: "pivotal", index: 13 }]')}
  ${kv('variables', '<span class="m">box</span> = phraseNote; <span class="m">label</span> = "1 phrase often sounds machine-written (click to find it):"; <span class="m">b</span> = one button per phrase')}
  ${kv('returns', 'nothing. Each button has its own click listener that selects the phrase in Body.')}`)}`);

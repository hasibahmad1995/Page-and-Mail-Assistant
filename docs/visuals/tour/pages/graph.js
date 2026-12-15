const P = [];

P.push(`<h1>server/graph.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>3 states: ChatState, DraftState, HumanizeState</span></div>
  <div class="kv r"><b>Functions:</b><span>18: the steps of 3 flows, and the functions that build them</span></div>
  <div class="kv r"><b>Variables:</b><span>3 flows: chat_flow, draft_flow, humanize_flow</span></div>
  <div class="kv r"><b>Imports:</b><span>LangGraph, and from llm, email_parse, factcheck, humanize, prompts, routing</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> the order of steps for a chat message, the Draft email button, and Humanize.</p>`);

P.push(`<h1>Words used here</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>LangGraph</b><span class="what">a library for writing a process as steps and arrows.</span></div>
  <div class="def r"><b>Node</b><span class="what">one step: a function.</span></div>
  <div class="def r"><b>Edge</b><span class="what">an arrow: which step comes next.</span></div>
  <div class="def r"><b>Conditional edge</b><span class="what">a small function that looks at the data and picks the next step.</span></div>
  <div class="def r"><b>State</b><span class="what">a dictionary passed from step to step. Each step returns only the parts it changes.</span></div>
</div>`);

P.push(`<h1>The chat flow</h1>
<div class="chain">
  <div class="r"><b>route</b> <span class="soft">ask the AI: answer, or call write_email?</span></div>
  <div class="fork"><div class="r">answer ${right} <b>answer</b> ${right} end</div></div>
  <div class="arrow draw r">${down(28)}<span class="lbl soft">write_email</span></div>
  <div class="r"><b>write_email</b> <span class="soft">ask the AI for the email</span></div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r"><b>read_email</b> <span class="soft">find the &lt;email&gt; block</span></div>
  <div class="fork"><div class="r">none ${right} treat as an answer ${right} end</div></div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r"><b>check_recipient</b> ${right} end</div>
</div>`);

P.push(`<h1>How many AI calls</h1>
<div class="rows">
  <div class="kv r"><b>a question</b><span>1 call: route, and its text is the answer</span></div>
  <div class="kv r"><b>AI asks for an email</b><span>2 calls: route, then write_email</span></div>
</div>
<p class="r" style="margin-top:14px"><b>Why two calls for an email:</b> small models given the long email rules answer plain questions with an email (phi3 did for 7 of 12 questions in testing). So the first call gets short chat rules, and only the second gets the email rules.</p>
<p class="r soft" style="margin-top:10px">The server window prints which path sent it: "email step, sent by: tool / marker".</p>`);

P.push(`<h1>The draft flow</h1>
<div class="chain">
  <div class="r"><b>write_email</b> <span class="soft">email rules + "Write the email now..."</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r"><b>read_email</b> <span class="soft">find the &lt;email&gt; block</span></div>
  <div class="fork"><div class="r">not found ${right} the whole reply goes into Body, layout = "unexpected"</div></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r"><b>check_recipient</b> <span class="soft">only allowed addresses in To</span></div>
</div>
<p class="r" style="margin-top:12px">Always one AI call. No routing: the button already says "I want an email".</p>`);

P.push(`<h1>The Humanize flow</h1>
<div class="chain">
  <div class="r">1. <b>rewrite</b> <span class="soft">AI rewrites the whole email</span></div>
  <div class="arrow draw r">${down(26)}</div>
  <div class="r">2. <b>safe_fixes</b> <span class="soft">code removes filler, fixes punctuation</span></div>
  <div class="arrow draw r">${down(26)}</div>
  <div class="r">3. <b>fix_sentences</b> <span class="soft">AI fixes flagged sentences one by one</span></div>
  <div class="arrow draw r">${down(26)}</div>
  <div class="r">4. <b>plain_swaps</b> <span class="soft">code swaps leftover phrases for plain words</span></div>
  <div class="arrow draw r">${down(26)}</div>
  <div class="r">5. <b>report</b> <span class="soft">changed? dropped or added facts?</span></div>
</div>`);

P.push(`<h1>Each Humanize step must improve</h1>
<p class="r">A step's result is kept only if it has <b>fewer</b> machine-sounding phrases and the <b>same</b> facts (numbers, links, addresses).</p>
<p class="r" style="margin-top:12px">The rewrite is also thrown away if it changed the language.</p>
<p class="r" style="margin-top:12px"><b>Why:</b> a plain full rewrite, pressed again and again, brought the phrases back. phi3 did it 8 times in 9 presses.</p>
<p class="r" style="margin-top:12px">To is never changed by Humanize.</p>`);

P.push(prob(`You asked for an email. It came as a chat answer.`,
  `route chose "answer" (the AI did not call write_email), or read_email found no &lt;email&gt; block.`,
  `The server window: was "email step, sent by" printed? If not, routing chose answer. See routing.py.`));

P.push(prob(`"The email came back in an unexpected layout ..."`,
  `draft_read found no &lt;email&gt; block in the AI's reply.`,
  `Press Draft email again, or edit by hand. Small models break the format more often.`));

P.push(prob(`Humanize: "Nothing to change".`,
  `After all 5 steps, Subject and Body are exactly as before.`,
  `No listed phrase was found, or no step's result passed the checks.`));

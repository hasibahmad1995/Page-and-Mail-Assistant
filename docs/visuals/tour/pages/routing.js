const P = [];

P.push(`<h1>server/routing.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>1: route_or_answer</span></div>
  <div class="kv r"><b>Variables:</b><span>WRITE_EMAIL_TOOL, MARKER_RE, no_tools</span></div>
  <div class="kv r"><b>Imports:</b><span>from llm, jscompat, prompts</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it decides whether a chat message asks for an email or for an answer.</p>`);

P.push(`<h1>One decider: the AI</h1>
<div class="chain">
  <div class="r">every chat message</div>
  <div class="arrow draw r">${down(32)}</div>
  <div class="r"><b>route_or_answer</b>: the AI answers, or calls write_email</div>
</div>
<p class="r" style="margin-top:14px">graph.py starts the chat flow with the route step.</p>
<p class="r soft" style="margin-top:10px">Until 29 Nov a word check (wants_draft: fixed word patterns, no AI) sent clear email requests past the AI. It was removed: a wrong match started an email nobody asked for, and fixed word lists break the project's design rule.</p>`);

P.push(`<h1>Tool calling</h1>
<p class="r"><b>Tool calling</b>: the request lists tools the AI may use. Instead of writing text, the AI can reply with a structured "call this tool" note.</p>
<p class="r" style="margin-top:12px">Here there is one tool, <span class="m">write_email</span>, with no inputs. Its description says: use it only when the user wants an email written or changed.</p>
<p class="r" style="margin-top:12px">The reply then has either text (an answer) or <span class="m">write_email</span> in its <span class="m">tool_calls</span> list. The server checks which.</p>
<p class="r soft" style="margin-top:10px">Real example (qwen3, 26 Nov): "ping lena about the deadline for me" ${right} write_email.</p>`);

P.push(`<h1>When a model cannot use tools</h1>
<div class="chain">
  <div class="r">try with the tool</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">refused with a 4xx status, not 401, 403 or 429 <span class="soft">(phi3: 400 "does not support tools")</span></div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">same request in <b>marker</b> mode: "reply with only &lt;write_email/&gt;"</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r"><span class="m">MARKER_RE</span> looks for &lt;write_email in the text</div>
  <div class="arrow draw r">${down(30)}</div>
  <div class="r">"baseUrl|model" goes into <span class="m">no_tools</span>: marker mode directly from now on</div>
</div>
<p class="r soft" style="margin-top:10px">401, 403, 429 are about the key or limits, not tools, so they are passed on as errors.</p>`);

P.push(prob(`A question was turned into an email.`,
  `The AI called write_email (or wrote the marker).`,
  `The server window prints "email step, sent by: tool" or "marker".`));

P.push(prob(`An email request was answered with text.`,
  `The AI did not call the tool.`,
  `Press Draft email instead, which always writes an email.`));

P.push(prob(`With phi3, the first message after starting the server is slower.`,
  `no_tools lives in memory only. After a restart, the first try with the tool fails again, then marker mode is used.`,
  `Expected. Lines 18 and 26-35.`));

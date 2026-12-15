const P = [];

P.push(`<h1>server/models.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>23 Pydantic models</span></div>
  <div class="kv r"><b>Functions:</b><span>none</span></div>
  <div class="kv r"><b>Variables:</b><span>none</span></div>
  <div class="kv r"><b>Imports:</b><span>typing, pydantic</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it defines the exact shape of every request and every reply between the panel and the server.</p>`);

P.push(`<h1>What a Pydantic model is</h1>
<p class="r">A class that lists fields, each with a type and often a default value:</p>
<div class="box" style="margin-top:12px"><p class="r m" style="font-size:.8em">class Draft(Model):<br>&nbsp;&nbsp;to: str = ""<br>&nbsp;&nbsp;subject: str = ""<br>&nbsp;&nbsp;body: str = ""</p></div>
<p class="r" style="margin-top:12px">When JSON arrives, Pydantic checks it against the model: are the fields there, are the types right? Then it turns it into a Python object: <span class="m">draft.subject</span>.</p>
<p class="r" style="margin-top:12px">Wrong JSON is refused before any of our code runs.</p>`);

P.push(`<h1>Two spellings of one name</h1>
<p class="r">JavaScript writes names like <span class="m">baseUrl</span> (camelCase). Python writes <span class="m">base_url</span> (snake_case).</p>
<p class="r" style="margin-top:12px">The base class <span class="m">Model</span> (line 13) sets <span class="m">alias_generator=to_camel</span>: each Python name gets a camelCase twin.</p>
<div class="rows" style="margin-top:12px">
  <div class="kv r"><b>in</b><span>JSON <span class="m">baseUrl</span> becomes Python <span class="m">base_url</span></span></div>
  <div class="kv r"><b>out</b><span>Python <span class="m">prompt_tokens</span> goes out as <span class="m">promptTokens</span></span></div>
</div>`);

P.push(`<h1>The request shapes</h1>
<div class="rows">
  <div class="kv r"><b>Context</b><span>settings, ctxWindow, page, messages, draft, files: what every AI request carries</span></div>
  <div class="kv r"><b>ChatRequest</b><span>Context + text (the new message)</span></div>
  <div class="kv r"><b>HumanizeRequest</b><span>Context; draft = the boxes as they are now</span></div>
  <div class="kv r"><b>FromTextRequest</b><span>Context + text (a chat reply)</span></div>
  <div class="kv r"><b>CheckRequest</b><span>body, and Context only if needed</span></div>
</div>
<p class="r soft" style="margin-top:12px"><span class="m">class ChatRequest(Context)</span>: ChatRequest has all of Context's fields, plus its own. This is called inheritance.</p>`);

P.push(`<h1>The reply shapes</h1>
<div class="rows">
  <div class="kv r"><b>ChatReply</b><span>kind ("answer" or "email"), route, text, offerDraft, draft, note</span></div>
  <div class="kv r"><b>DraftReply</b><span>draft, layout ("email" or "unexpected")</span></div>
  <div class="kv r"><b>HumanizeReply</b><span>changed, draft, report (dropped, added, phrases)</span></div>
  <div class="kv r"><b>CheckReply</b><span>phrases, leaks</span></div>
  <div class="kv r"><b>ErrorInfo</b><span>kind, text, openSettings</span></div>
</div>
<p class="r" style="margin-top:12px">The three AI replies also carry <span class="m">usage</span> (promptTokens) and <span class="m">ollamaCtx</span>.</p>`);

P.push(`<h1>Only these values</h1>
<p class="r"><span class="m">Literal[...]</span> allows only the listed values:</p>
<div class="rows" style="margin-top:12px">
  <div class="kv r"><b>role</b><span>"user" or "assistant"</span></div>
  <div class="kv r"><b>file kind</b><span>"cv", "letter" or "instructions"</span></div>
  <div class="kv r"><b>reply kind</b><span>"answer" or "email"</span></div>
</div>
<p class="r" style="margin-top:12px">Anything else is refused with a clear message.</p>`);

P.push(prob(`422 with "Field required" or "Input should be 'user' or 'assistant'".`,
  `The panel sent JSON that does not match a model here.`,
  `The message names the field. Fix the side that is wrong: src/server.js or this file.`));

P.push(prob(`A number in the panel stays empty, though the server sends it.`,
  `The two sides spell the name differently. This happened on 25 Nov: the panel read promptTokens while the reply carried prompt_tokens.`,
  `The alias rule (line 13) and the name the panel reads.`));

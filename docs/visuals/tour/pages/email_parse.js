const P = [];

P.push(`<h1>server/email_parse.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>5: emails_in, extract_email, plain_email, checked_draft, draft_note</span></div>
  <div class="kv r"><b>Variables:</b><span>EMAIL_RE, BAD_TLD, GREETING_RE, and helper patterns</span></div>
  <div class="kv r"><b>Imports:</b><span>from jscompat</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it takes the email out of the AI's reply, and makes sure To holds only a real address.</p>`);

P.push(`<h1>extract_email(): reading the reply</h1>
<div class="chain">
  <div class="r">find <span class="m">&lt;email&gt; ... &lt;/email&gt;</span></div>
  <div class="fork"><div class="r">no tags, but a "Subject:" line? ${right} start at the first To: or Subject: line</div>
  <div class="r">neither? ${right} no email (None)</div></div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">read the header lines: To, Subject</div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">the rest is the body. Empty body? ${right} no email</div>
  <div class="arrow draw r">${down(28)}</div>
  <div class="r">text outside the block = one short note for the chat</div>
</div>
<p class="r soft" style="margin-top:8px">Lead-ins like "Here is your email:" are dropped, and a note over 300 characters is dropped too.</p>`);

P.push(`<h1>plain_email(): an email without tags</h1>
<p class="r">Sometimes the AI writes an email as plain chat text.</p>
<p class="r" style="margin-top:12px">plain_email looks for a greeting line: Dear, Hello, Hi, Good morning, Sehr geehrte, Liebe, Hallo ... From there to the end is the body.</p>
<p class="r" style="margin-top:12px">It needs at least 3 non-empty lines. Otherwise it is not an email.</p>
<p class="r" style="margin-top:12px">Used for the "Move to draft box" button, and when Draft email gets an unexpected layout.</p>`);

P.push(`<h1>checked_draft(): who may be in To</h1>
<p class="r"><b>Allowed</b> = addresses found on the page + addresses you typed in the chat.</p>
<div class="chain" style="margin-top:12px">
  <div class="r">the AI's To is in Allowed? ${right} keep it</div>
  <div class="arrow draw r">${down(28)}<span class="lbl soft">no</span></div>
  <div class="r">a draft already had a To? ${right} keep that one</div>
  <div class="arrow draw r">${down(28)}<span class="lbl soft">no</span></div>
  <div class="r">exactly one address on the page? ${right} use it</div>
  <div class="arrow draw r">${down(28)}<span class="lbl soft">no</span></div>
  <div class="r">leave To empty; you pick</div>
</div>
<p class="r soft" style="margin-top:10px">Why no guessing among several: taking the first address once sent an application to a privacy@ address.</p>`);

P.push(`<h1>A real case</h1>
<p class="r">Test page: Nordwind Robotics. The page lists one address: <span class="m">jobs@nordwind.example</span>. The contact person is Lena Brandt.</p>
<p class="r" style="margin-top:12px">phi3 wrote <span class="m">lena@nordwind.example</span> in To. That address is not on the page. The model made it up.</p>
<p class="r" style="margin-top:12px">checked_draft: not allowed ${right} removed ${right} one address on the page ${right} To = jobs@nordwind.example.</p>`);

P.push(`<h1>draft_note(): the chat line</h1>
<p class="r">When the email goes to the draft box, the chat gets a short note instead of the whole email:</p>
<div class="rows" style="margin-top:10px;gap:6px">
  <p class="r">"I've put the email in the Email draft box above."</p>
  <p class="r">+ "Pick the recipient under To." if To is empty and the page has several addresses</p>
  <p class="r">+ "Fill in the recipient under To." if the page has none</p>
</div>`);

P.push(prob(`To is empty after Draft email.`,
  `The AI's address was not on the page, and the page has several addresses or none.`,
  `Pick one of the buttons under To, or type it.`));

P.push(prob(`The address you wanted was removed from To.`,
  `It is not on the page, and you did not type it in the chat.`,
  `Type it once in the chat, for example "send it to anna@uni.fi". Then it is allowed.`));

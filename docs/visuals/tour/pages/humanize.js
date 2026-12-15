const P = [];

P.push(`<h1>server/humanize.py contains</h1>
<div class="box rows">
  <div class="kv r"><b>Classes:</b><span>none</span></div>
  <div class="kv r"><b>Functions:</b><span>14, for finding phrases and for each Humanize step</span></div>
  <div class="kv r"><b>Variables:</b><span>MACHINE_PHRASES (43), SAFE_FIXES (6), PLAIN_SWAPS (40), the AI instructions, and word lists for the language guess</span></div>
  <div class="kv r"><b>Imports:</b><span>from llm, email_parse, factcheck, jscompat, prompts</span></div>
</div>
<p class="r" style="margin-top:20px"><b>Its job:</b> it finds machine-sounding phrases, and holds the pieces of each Humanize step. The order of the steps is in graph.py.</p>`);

P.push(`<h1>machine_phrases(): the phrase finder</h1>
<p class="r"><span class="m">MACHINE_PHRASES</span> is a fixed list of 43 patterns, English and German. Examples: "I hope this email finds you well", "delve", "leverage", "passionate about", the long dash —, "hiermit bewerbe ich mich".</p>
<p class="r" style="margin-top:12px">Sources (line 25): Wikipedia's "Signs of AI writing", words that grew after ChatGPT (Kobak et al. 2024), German application advice.</p>
<p class="r" style="margin-top:12px">It returns each phrase found, once, with its position.</p>
<p class="r" style="margin-top:12px">Used twice: the buttons under the draft (/check), and counting phrases inside Humanize.</p>`);

P.push(`<h1>This part is a word list</h1>
<p class="r">The finder only knows the 43 listed phrases. New machine-like wording that is not on the list is not found, and Humanize does not count it.</p>
<p class="r" style="margin-top:12px">This goes against your design rule against fixed word lists. It is a known open item.</p>`);

P.push(`<h1>The pieces of each step</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>1 rewrite</b><span class="what"><span class="m">humanize_messages</span> builds the request: rules + your old letters for style + the flagged phrases + the email.</span></div>
  <div class="def r"><b>2 safe_fixes</b><span class="what">code only: removes "I hope this email finds you well", "Moreover," at a sentence start, turns — into a comma.</span></div>
  <div class="def r"><b>3 fix_sentences</b><span class="what">sends only the flagged sentences, numbered, to the AI. Each answer is checked by <span class="m">good_sentence</span>. Up to 2 tries.</span></div>
  <div class="def r"><b>4 plain_swaps</b><span class="what">code only: "leverage" → "use", "showcase" → "show", "passionate about" → "interested in" ...</span></div>
</div>`);

P.push(`<h1>good_sentence(): is the AI's sentence better?</h1>
<p class="r">The new sentence is used only if all of these hold:</p>
<div class="rows" style="margin-top:10px;gap:6px">
  <p class="r">one line, and not much longer (at most 1.6 × old + 20 characters)</p>
  <p class="r">fewer listed phrases than the old one</p>
  <p class="r">every number, link and address kept, none added</p>
  <p class="r">same language</p>
</div>`);

P.push(`<h1>Smaller helpers</h1>
<div class="rows" style="gap:14px">
  <div class="def r"><b>sentences_of</b><span class="what">splits at . ! ? followed by a space, and at line breaks. "Dr." "Ref." "z. B." do not end a sentence.</span></div>
  <div class="def r"><b>lang_of</b><span class="what">counts common short German and English words. Needs 8 or more. One language more than twice the other wins; otherwise "unsure".</span></div>
  <div class="def r"><b>keep_frame</b><span class="what">puts your original greeting and sign-off back. Models swapped "Dear" for "Hi" and "Kind regards" for "Best wishes" in testing.</span></div>
</div>`);

P.push(prob(`Humanize says there is nothing to change, but the email still sounds stiff.`,
  `None of the 43 listed phrases is in it, so no step has anything to improve.`,
  `Edit by hand, or ask in the chat: "make it sound more natural".`));

P.push(prob(`After Humanize, a ⚠ "Dropped" or "Added" note appears.`,
  `A fact changed between the old and new draft (factcheck.py).`,
  `Check the named items. Press Undo to go back.`));

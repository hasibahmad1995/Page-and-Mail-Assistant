"""Humanize: finding machine-sounding phrases and the steps that reword a draft. The flow itself is in graph.py."""
from . import llm
from .email_parse import GREETING_RE
from .factcheck import hard_facts
from .jscompat import js_re, js_trim, u16len
from .prompts import user_writing

# "Humanize": a second pass over the draft that changes wording only; the code then checks the hard facts survived
HUMANIZE_RULES = "\n".join([
    "You edit an email so it reads as if the sender wrote it themselves: natural, plain and direct.",
    "Keep every fact exactly as it is: names, numbers, dates, reference codes, email addresses, links, skills and claims. Add no new fact, claim, detail or example.",
    "Keep the language, the greeting, the sign-off, the level of formality (e.g. German \"Sie\") and the order of the paragraphs. Keep about the same length.",
    "Change the wording where it sounds stiff or generic: use plain, everyday words, mix short and longer sentences, say things directly, and use ordinary commas and full stops.",
    "Plain is not casual: write complete, grammatical sentences that are as polite as the original, without slang.",
    "The body is plain text, without markdown, bullet points or bold.",
    "If <user_writing> is given, match its tone, sentence length and typical phrasing. Never copy names, companies, positions or facts from those letters into this email.",
    "Reply with only the edited email in exactly this format:",
    "<email>",
    "Subject: <subject line>",
    "",
    "<email body>",
    "</email>",
])

# Phrases that often mark machine-written email, from Wikipedia's "Signs of AI writing", the words that grew most in
# text after ChatGPT (Kobak et al. 2024), and German application-writing advice. English and German only.
MACHINE_PHRASES = [js_re(p, f) for p, f in [
    (r"\bI hope (?:this|my) (?:e-?mail|message) finds you well\b", "i"),
    (r"\bI am writing to express my (?:\w+ )?interest\b", "i"),
    (r"\bI(?: am|'m) (?:thrilled|excited|delighted|eager) to\b", "i"),
    (r"\bdelv(?:e|es|ed|ing)\b", "i"),
    (r"\bshowcas(?:e|es|ed|ing)\b", "i"),
    (r"\bunderscor(?:e|es|ed|ing)\b", "i"),
    (r"\btestament to\b", "i"),
    (r"\btapestry\b", "i"),
    (r"\bpivotal\b", "i"),
    (r"\bseamless(?:ly)?\b", "i"),
    (r"\bmeticulous(?:ly)?\b", "i"),
    (r"\bintricate\b", "i"),
    (r"\binvaluable\b", "i"),
    (r"\bfoster(?:s|ed|ing)?\b", "i"),
    (r"\bleverag(?:e|es|ed|ing)\b", "i"),
    (r"\bcutting[- ]edge\b", "i"),
    (r"\bfast[- ]paced\b", "i"),
    (r"\b(?:ever[- ])?(?:evolving|changing) landscape\b", "i"),
    (r"\bin today's \w+(?: \w+)? world\b", "i"),
    (r"\b(?:deeply |truly )?passionate about\b", "i"),
    (r"\baligns? (?:perfectly |seamlessly |closely )?with\b", "i"),
    (r"\bunique opportunity\b", "i"),
    (r"\bhon(?:e|ed|ing) my\b", "i"),
    (r"\bembark(?:ed|ing)? on\b", "i"),
    (r"\bmy (?:academic |professional |research )?journey\b", "i"),
    (r"\b(?:would|will) be a valuable asset\b", "i"),
    (r"\bI am confident that my\b", "i"),
    (r"\bThank you for your time and consideration\b", "i"),
    (r"\bI look forward to the (?:opportunity|possibility) to\b", "i"),
    (r"(?:^|[.!?]\s+)(?:Furthermore|Moreover|Additionally),", "m"),
    (r"\bnot only\b[^.\n]{1,60}\bbut also\b", "i"),
    (r"—", ""),
    (r"\bIch hoffe, (?:diese|meine) (?:E-?Mail|Nachricht) erreicht Sie\b", "i"),
    (r"\bhiermit bewerbe ich mich\b", "i"),
    (r"\bmit großem Interesse habe ich\b", "i"),
    (r"\bmit großer Begeisterung\b", "i"),
    (r"\bleidenschaftlich\w*", "i"),
    (r"\bnahtlos\w*", "i"),
    (r"\bspannende[nr]? Herausforderung\w*", "i"),
    (r"\bin der heutigen (?:schnelllebigen|dynamischen)\b", "i"),
    (r"\bwertvolle[n]? Bereicherung\b", "i"),
    (r"\bIch bin (?:fest )?davon überzeugt\b", "i"),
    (r"\bdynamische[nms]? (?:Team|Umfeld)\b", "i"),
]]

_LEADING_PUNCT = js_re(r"^[.!?\s]+")
_FIRST_WORD_CHAR = js_re(r"[^.!?\s]")


def machine_phrases(text):
    """Each machine-sounding phrase once, in the order it appears in the text."""
    found = []
    for r in MACHINE_PHRASES:
        m = r.search(text)
        if m:
            lead = _FIRST_WORD_CHAR.search(m.group(0))
            found.append({"text": _LEADING_PUNCT.sub("", m.group(0)), "index": m.start() + (lead.start() if lead else -1)})
    return sorted(found, key=lambda f: f["index"])


def phrase_count(text):
    return len(machine_phrases(text))


# ---------- Humanize, step by step: each step may only lower the number of flagged phrases ----------
# Fixes the code can make itself: filler that carries no information, and punctuation.
SAFE_FIXES = [
    (js_re(r"\bI hope (?:this|my) (?:e-?mail|message) finds you well[.!]?[ \t]*", "gi"), lambda m: ""),
    (js_re(r"\bIch hoffe, (?:diese|meine) (?:E-?Mail|Nachricht) erreicht Sie[^.!\n]*[.!]?[ \t]*", "gi"), lambda m: ""),
    # "Moreover, during my internship" -> "During my internship"
    (js_re(r"(^|[.!?][ \t]+)(?:Furthermore|Moreover|Additionally),[ \t]+(\p{L})", "gmu"), lambda m: m.group(1) + m.group(2).upper()),
    (js_re(r"\bThank you for your time and consideration\b", "gi"), lambda m: "Thank you for your time"),
    (js_re(r"\b([Hh])iermit bewerbe ich mich\b", "g"), lambda m: ("Ich" if m.group(1) == "H" else "ich") + " bewerbe mich"),
    # a long dash between parts of a sentence -> comma (the shorter "–" is ordinary, e.g. in German, and stays)
    (js_re(r"[ \t]*—[ \t]*", "g"), lambda m: ", "),
]
_LINE_START_SPACE = js_re(r"^[ \t]+(?=\S)", "gm")
_MANY_BLANK = js_re(r"\n{3,}", "g")


def safe_fixes(body):
    out = body
    for r, to in SAFE_FIXES:
        out = r.sub(to, out)
    # a removed sentence can leave an empty line start or a doubled blank line
    return _MANY_BLANK.sub("\n\n", _LINE_START_SPACE.sub("", out))


# sentences with their positions; "Ref." "Dr." "z. B." and the like don't end a sentence
ABBREV = js_re(r"\b(ref|dr|prof|mr|mrs|ms|st|nr|no|ca|bzw|inkl|e\.g|i\.e|z\.\s?b|u\.\s?a|vgl|etc)\.$", "i")
_SPACE = js_re(r"\s")


def sentences_of(body):
    out = []
    start = 0

    def end(i):
        nonlocal start
        text = js_trim(body[start:i])
        if text:
            out.append({"start": body.find(text, start), "text": text})
        start = i

    i = 0
    while i < len(body):
        ch = body[i]
        if ch == "\n":
            end(i)
            start = i + 1
        elif ch in ".!?" and (i + 1 >= len(body) or _SPACE.match(body[i + 1])) and not ABBREV.search(body[start:i + 1]):
            end(i + 1)
        i += 1
    end(len(body))
    return out


# The last step of Humanize: a plain word for each flagged phrase that has one fitting any sentence.
# Used for whatever the model left behind, so a press of Humanize always ends with fewer phrases.
def _verb(forms):
    return lambda m: forms.get(m.group(0).lower(), m.group(0))


_DOLLAR = js_re(r"\$(\d)", "g")


def _text(s):
    # a fixed replacement; "$1" is the first group, as in JavaScript
    return lambda m: _DOLLAR.sub(lambda d: m.group(int(d.group(1))) or "", s)


PLAIN_SWAPS = [
    (js_re(r"\bI am (?:thrilled|excited|delighted|eager) to\b", "gi"), _text("I would like to")),
    (js_re(r"\bI'm (?:thrilled|excited|delighted|eager) to\b", "gi"), _text("I'd like to")),
    (js_re(r"\b(?:perfectly |seamlessly |closely )?align(s?) (?:perfectly |seamlessly |closely )?with\b", "gi"), lambda m: "match" + ("es" if m.group(1) else "")),
    (js_re(r"\b(?:deeply |truly )?passionate about\b", "gi"), _text("interested in")),
    (js_re(r"\b(hone|honed|honing) my\b", "gi"), lambda m: {"hone": "improve", "honed": "improved", "honing": "improving"}[m.group(1).lower()] + " my"),
    (js_re(r"\bshowcas(?:e|es|ed|ing)\b", "gi"), _verb({"showcase": "show", "showcases": "shows", "showcased": "showed", "showcasing": "showing"})),
    (js_re(r"\bunderscor(?:e|es|ed|ing)\b", "gi"), _verb({"underscore": "show", "underscores": "shows", "underscored": "showed", "underscoring": "showing"})),
    (js_re(r"\bdelv(?:e|es|ed|ing)\b", "gi"), _verb({"delve": "look", "delves": "looks", "delved": "looked", "delving": "looking"})),
    (js_re(r"\bleverag(?:e|es|ed|ing)\b", "gi"), _verb({"leverage": "use", "leverages": "uses", "leveraged": "used", "leveraging": "using"})),
    (js_re(r"\bfoster(?:s|ed|ing)?\b", "gi"), _verb({"foster": "build", "fosters": "builds", "fostered": "built", "fostering": "building"})),
    (js_re(r"\bembark(?:ed|ing)? on\b", "gi"), _verb({"embark on": "start", "embarked on": "started", "embarking on": "starting"})),
    (js_re(r"\ba testament to\b", "gi"), _text("proof of")),
    (js_re(r"\btestament to\b", "gi"), _text("proof of")),
    (js_re(r"\bpivotal\b", "gi"), _text("key")),
    (js_re(r"\bseamlessly\b", "gi"), _text("smoothly")),
    (js_re(r"\bseamless\b", "gi"), _text("smooth")),
    (js_re(r"\bmeticulously\b", "gi"), _text("carefully")),
    (js_re(r"\bmeticulous\b", "gi"), _text("careful")),
    (js_re(r"\bintricate\b", "gi"), _text("complex")),
    (js_re(r"\ban invaluable\b", "gi"), _text("a very useful")),
    (js_re(r"\binvaluable\b", "gi"), _text("very useful")),
    (js_re(r"\bcutting[- ]edge\b", "gi"), _text("modern")),
    (js_re(r"\bfast[- ]paced\b", "gi"), _text("busy")),
    (js_re(r"\ba unique opportunity\b", "gi"), _text("an opportunity")),
    (js_re(r"\bunique opportunity\b", "gi"), _text("opportunity")),
    (js_re(r"\bmy academic journey\b", "gi"), _text("my studies")),
    (js_re(r"\bmy professional journey\b", "gi"), _text("my career")),
    (js_re(r"\bmy research journey\b", "gi"), _text("my research")),
    (js_re(r"\bmy journey\b", "gi"), _text("my path")),
    (js_re(r"\bbe a valuable asset\b", "gi"), _text("be a good addition")),
    (js_re(r"\bI am confident that my\b", "gi"), _text("I believe my")),
    (js_re(r"\bI look forward to the (?:opportunity|possibility) to\b", "gi"), _text("I would be glad to")),
    (js_re(r"\bdynamic (team|environment)\b", "gi"), _text("$1")),
    (js_re(r"\bmit großer Begeisterung\b", "gi"), _text("gern")),
    (js_re(r"\bIch bin (?:fest )?davon überzeugt\b", "g"), _text("Ich bin sicher")),
    (js_re(r"\beine wertvolle Bereicherung\b", "gi"), _text("eine Verstärkung")),
    (js_re(r"\bwertvolle[n]? Bereicherung\b", "gi"), _text("Verstärkung")),
    (js_re(r"\bdynamische[nms]? (Team|Umfeld)\b", "gi"), _text("$1")),
    (js_re(r"\bspannende[nr]? (Herausforderung\w*)", "gi"), _text("$1")),
    (js_re(r"\bnahtlos(\w*)", "gi"), _text("reibungslos$1")),
]
_UPPER_START = js_re(r"^\p{Lu}", "u")
_LOWER_START = js_re(r"^\p{Ll}", "u")


def plain_swaps(text):
    out = text
    for r, to in PLAIN_SWAPS:
        def swap(m, to=to):
            new = to(m)
            # keep a capital letter at the start of a sentence
            if _UPPER_START.search(m.group(0)) and _LOWER_START.search(new):
                new = new[0].upper() + new[1:]
            return new
        out = r.sub(swap, out)
    return out


def good_sentence(old_s, new_s, lang):
    """The model's version of one sentence is used only if it is plainly better and nothing was lost."""
    if not new_s or "\n" in new_s or u16len(new_s) > u16len(old_s) * 1.6 + 20:
        return False
    if phrase_count(new_s) >= phrase_count(old_s):
        return False
    kept = set(hard_facts(new_s))
    old_facts = set(hard_facts(old_s))
    if any(f not in kept and f not in new_s.lower() for f in old_facts):
        return False
    if any(f not in old_facts for f in kept):
        return False
    lang_new = lang_of(new_s + " " + new_s)   # short text: count twice so the guess isn't empty
    return not lang or not lang_new or lang_new == lang


FIX_RULES = "\n".join([
    "You improve single sentences of an email so they sound natural and plain, the way a capable person writes.",
    "For each numbered sentence, say the same thing in plain words. Keep its meaning, every name and number, its language and its politeness.",
    "Reply with only the improved sentences, numbered the same way, one per line.",
])
_THINK = js_re(r"<think>[\s\S]*?<\/think>", "g")
_NUMBERED = js_re(r"^\s*(\d+)[.)]\s*(.+?)\s*$")
_QUOTES = js_re(r"^[\"“]|[\"”]$", "g")


def _ask_line(k, s):
    return (str(k + 1) + ". " + s["text"] + "\n   (sounds machine-written: " +
            ", ".join("\"" + p["text"] + "\"" for p in machine_phrases(s["text"])) + ")")


async def fix_sentences(settings, body, lang):
    flagged = [s for s in sentences_of(body) if phrase_count(s["text"]) > 0]
    if not flagged:
        return body
    fixed = {}
    for attempt in range(2):
        if len(fixed) >= len(flagged):
            break
        todo = [(s, i) for i, s in enumerate(flagged) if i not in fixed]
        # the first time every flagged sentence is listed; a second try lists only those not fixed yet
        ask = "\n".join(_ask_line(i if attempt == 0 else k, s) for k, (s, i) in enumerate(todo))
        try:
            reply = (await llm.call_llm(settings, [
                {"role": "system", "content": FIX_RULES},
                {"role": "user", "content": "Email for context:\n" + body + "\n\nSentences to improve:\n" + ask}]))["content"]
        except Exception as e:   # the steps before and after still run
            print("[Page and Mail Assistant] sentence fix failed:", e)
            break
        answers = {}
        for line in _THINK.sub("", reply).split("\n"):
            m = _NUMBERED.search(line)
            if m:
                answers[int(m.group(1))] = _QUOTES.sub("", m.group(2))
        for k, (s, i) in enumerate(todo):
            cand = answers.get(i + 1 if attempt == 0 else k + 1)
            if cand and good_sentence(s["text"], cand, lang):
                fixed[i] = cand
    # replace from the end so earlier positions stay right
    out = body
    for i, text in sorted(fixed.items(), key=lambda x: -flagged[x[0]]["start"]):
        s = flagged[i]
        out = out[:s["start"]] + text + out[s["start"] + len(s["text"]):]
    return out


_EMAIL_TAGS = js_re(r"<\/?email>", "gi")


def humanize_messages(ctx, draft):
    """Free mode's Humanize: the rules, the user's cover letters, and the word-list phrases found in the draft."""
    lines = [HUMANIZE_RULES, *user_writing(ctx)]
    flagged = ["\"" + f["text"] + "\"" for f in machine_phrases(draft["body"])]
    if flagged:
        lines += ["", "These parts of the draft sound machine-written; say the same thing in plain words: " + ", ".join(flagged) + "."]
    email = "<email>\nSubject: " + draft["subject"] + "\n\n" + _EMAIL_TAGS.sub("", draft["body"]) + "\n</email>"
    return [{"role": "system", "content": "\n".join(lines)}, {"role": "user", "content": email}]


# rough language guess from common short words; "" when unsure. Enough to notice a rewrite that switched language
# (phi3 turned a German draft into English in testing).
DE_WORDS = set("und ich die der das sie ihr ihre ihnen mit für nicht ist bei auf zu den dem ein eine einen habe mich mir wir von im als bin sehr ihrer meine meinen".split(" "))
EN_WORDS = set("and the i you your my with for not is at on to a have me we of as are be this that would very".split(" "))
_WORDS = js_re(r"[a-zäöüß]+", "g")


def lang_of(text):
    de = 0
    en = 0
    for m in _WORDS.finditer(text.lower()):
        w = m.group(0)
        de += w in DE_WORDS
        en += w in EN_WORDS
    if de + en < 8:
        return ""
    return "de" if de > en * 2 else "en" if en > de * 2 else ""


CLOSING_RE = js_re(r"^[ \t]*(kind regards|best regards|warm regards|regards|best wishes|best|sincerely|yours sincerely|yours faithfully|many thanks|thank you|thanks|cheers|mit freundlichen grüßen|freundliche grüße|viele grüße|beste grüße|herzliche grüße|liebe grüße)[,.!]?[ \t]*$", "gim")


def keep_frame(before, after):
    """The greeting and the sign-off are the user's choice (often set in saved info); models swapped them in testing
    ("Dear" -> "Hi", "Kind regards" -> "Best wishes"), so the code puts the originals back."""
    body = after
    g0 = GREETING_RE.search(before)
    g1 = GREETING_RE.search(body)
    if g0 and g1 and js_trim(g1.group(0)) != js_trim(g0.group(0)):
        body = body[:g1.start()] + js_trim(g0.group(0)) + body[g1.end():]
    c0 = _last(CLOSING_RE, before)
    c1 = _last(CLOSING_RE, body)
    if c0 and c1:
        body = body[:c1.start()] + js_trim(before[c0.start():])
    return body


def _last(r, s):
    m = None
    for m in r.finditer(s):
        pass
    return m

"""Checks on what the model says it found. Code does these, not the model.

The reliability loop (verify_rules), for every rule:
  has a source? -> each quote is on its page, long enough, from a trusted kind of source -> 2+ trusted sites left?
  -> answers one of the questions asked? -> kept. Anything that fails is discarded, and the reason is kept.
Shape check (shape_problems): the guide has the fields and types the rest of the code expects.

Guide shape (one file per email kind):
  {"kind": str, "description": str, "example_requests": [str, ...], "questions": [str, ...],
   "rules": {"<section>": [{"rule": str, "evidence": [{"source": id, "quote": str}, ...], "answers": [n, ...]}, ...]},
   "sources": [{"id": int, "url": str, "title": str, "kind": one of SOURCE_KINDS, "why": str}, ...]}
Each evidence item pairs one quote with the source it comes from.
answers holds the numbers of the questions the rule answers (1 = the first question).
"""
import copy
import re
import unicodedata
from urllib.parse import urlsplit

MIN_QUOTE_WORDS = 5     # a shorter quote could match a page by chance
MIN_SOURCES = 2       # a rule needs quotes from this many trusted sources with different content
COPY_RUN = 5          # words in a row compared to find copied pages
COPY_SHARE = 0.5      # share of the smaller page's 5-word runs that makes two pages copies (measured 2 Dec 2026:
                      # copies shared 69-100%, other pages 20% or less)

_SAME = str.maketrans({"\u2018": "'", "\u2019": "'", "\u201c": "'", "\u201d": "'", '"': "'",
                       "\u2013": "-", "\u2014": "-", "\u00a0": " "})


def normalize(text: str) -> str:
    """Lower case, one kind of quote mark, plain dashes, one space between words.

    Page text from Tavily is Markdown, where a backslash can hide before a sign: "\\[Course Name]" shows as
    "[Course Name]". Those backslashes are removed, so a quote copied from the shown text still matches.
    """
    text = re.sub(r"\\([\[\]()*_#.!`>+\-])", r"\1", text)
    text = unicodedata.normalize("NFKC", text).translate(_SAME).lower()
    return re.sub(r"\s+", " ", text).strip()


def quote_on_page(quote: str, page_text: str, min_words: int = MIN_QUOTE_WORDS) -> tuple[bool, str]:
    q = normalize(quote).strip(" .\"'")
    if len(q.split()) < min_words:
        return False, f"quote shorter than {min_words} words"
    if q not in normalize(page_text):
        return False, "quote not found on the page"
    return True, "ok"


def site(url: str) -> str:
    host = (urlsplit(url).hostname or "").lower()
    return host[4:] if host.startswith("www.") else host



def _word_runs(text: str, n: int = COPY_RUN) -> set[tuple]:
    """Every run of n words in a row in the text, after normalize."""
    words = re.findall(r"\w+", normalize(text))
    return {tuple(words[i:i + n]) for i in range(len(words) - n + 1)}


def copy_groups(pages: dict[str, str]) -> dict[str, int]:
    """Puts pages that copy each other into one group: {address: group number}.
    Two pages are copies when COPY_SHARE or more of the smaller page's 5-word runs are also on the other page.
    Chains join: if A copies B and B copies C, all three are one group. The company or site does not matter;
    only the text does. A page too short to have any 5-word run is a copy only of a page with the same text.
    """
    urls = list(pages)
    runs = {u: _word_runs(pages[u]) for u in urls}
    group = {u: i for i, u in enumerate(urls)}          # each page starts in its own group
    for i, u in enumerate(urls):
        for v in urls[i + 1:]:
            a, b = runs[u], runs[v]
            if a and b:
                copies = len(a & b) / min(len(a), len(b)) >= COPY_SHARE
            else:
                copies = normalize(pages[u]).strip() == normalize(pages[v]).strip() != ""
            if copies and group[u] != group[v]:
                old = group[v]                           # move v's whole group into u's group
                for w in urls:
                    if group[w] == old:
                        group[w] = group[u]
    return group


def shape_problems(guide) -> list[str]:
    if not isinstance(guide, dict):
        return ["the guide is not a JSON object"]
    problems = []
    for key, kind in [("kind", str), ("description", str), ("example_requests", list), ("rules", dict),
                      ("sources", list)]:
        if not isinstance(guide.get(key), kind):
            problems.append(f"'{key}' is missing or not a {kind.__name__}")
    if problems:
        return problems
    if not guide["kind"].strip():
        problems.append("'kind' is empty")
    ids = set()
    for i, s in enumerate(guide["sources"]):
        if not (isinstance(s, dict) and isinstance(s.get("id"), int) and isinstance(s.get("url"), str)):
            problems.append(f"source {i + 1} needs an integer 'id' and a 'url'")
        else:
            ids.add(s["id"])
    for section, rules in guide["rules"].items():
        if not isinstance(rules, list):
            problems.append(f"section '{section}' is not a list")
            continue
        for n, r in enumerate(rules, 1):
            where = f"{section} rule {n}"
            if not (isinstance(r, dict) and isinstance(r.get("rule"), str) and r["rule"].strip()):
                problems.append(f"{where}: 'rule' is missing or empty")
                continue
            ev = r.get("evidence")
            if not (isinstance(ev, list) and all(isinstance(e, dict) and isinstance(e.get("source"), int)
                                                 and isinstance(e.get("quote"), str) for e in ev)):
                problems.append(f"{where}: 'evidence' must be a list of {{source: number, quote: text}}")
            if not isinstance(r.get("answers", []), list):
                problems.append(f"{where}: 'answers' must be a list of question numbers")
    return problems


# The fixed list of source kinds the model picks from. Only the trusted ones count as proof.
TRUSTED_KINDS = ["university or school office", "professional body or government", "journal or research paper",
                 "expert writing from own experience", "established career or writing guide"]
UNTRUSTED_KINDS = ["content farm", "AI-written page", "forum or Q&A site", "social media post",
                   "product marketing", "other"]
SOURCE_KINDS = TRUSTED_KINDS + UNTRUSTED_KINDS

# What makes a source trusted (from Wikipedia's reliable-sources rule, Google's rater guidelines and
# "Who, How, Why" questions, NewsGuard, the CRAAP test): all 3 must hold, and the first 2 need a quote.
#   who:        a named person or organisation wrote it.
#   expertise:  that person or organisation works in this area.
#   purpose:    the page exists to help the reader, not to sell or to rank in search.
PURPOSES = ["to help the reader", "to sell a product", "to rank in search"]
MIN_PROOF_WORDS = 2     # a name line can be short, e.g. "By Christine Lee"


def name_in_address(name: str, url: str) -> bool:
    """A one-word name, letters only, that is part of the site's address: "Stanford" on advising.stanford.edu.
    A web address given as the name ("upjourney.com") does not count: it has a dot, so it is not a name.
    """
    word = name.strip()
    return word.isalpha() and word.lower() in site(url).split(".")


def agree(runs: list[dict]) -> dict:
    """Combine the labels of several labelling runs: {page number: label} each.
    A page is trusted if most runs labelled it trusted, with proofs: 2 of 3, or both of 2 when one run failed
    (since 2 Dec 2026; before, every run had to agree, and too few pages were trusted). Otherwise it takes the
    first untrusted label any run gave it. Each label gets "runs": the kind each run gave, in order.
    A page some run left out counts as not trusted by that run.
    """
    need = len(runs) // 2 + 1
    out = {}
    for i in set().union(*runs):
        labs = [r.get(i) for r in runs]
        kinds = [lab["kind"] if lab else "not labelled" for lab in labs]
        trusted = [lab for lab in labs if lab and lab["kind"] in TRUSTED_KINDS]
        if len(trusted) >= need:
            out[i] = {**trusted[0], "runs": kinds}
        else:
            bad = [lab for lab in labs if lab and lab["kind"] not in TRUSTED_KINDS]
            first_bad = bad[0] if bad else {"kind": "other", "why": "a run left this page out"}
            why = f"runs disagree: {len(trusted)} of {len(runs)} trusted" if trusted else first_bad.get("trust_why", "")
            out[i] = {**first_bad, "trust_why": why, "runs": kinds}
    return out


UNIVERSITY = "university or school office"


def prove_label(label: dict, url: str, title: str, text: str, is_university=None) -> dict:
    """Code checks the proofs behind a trusted label. Returns the label, with the kind changed to
    "unproven: <kind>" (an untrusted kind) when a proof fails, and the reason in "trust_why".
    The who and expertise quotes may come from the page text, its title, or its address.
    A "university or school office" label also needs a university address, checked by code (domains.py):
    a page can write any name in its text, but it cannot fake the address it is on.
    An untrusted label is returned as it is: proofs never raise a page to trusted.
    """
    if label.get("kind") not in TRUSTED_KINDS:
        return {**label, "trust_why": "untrusted kind"}
    if label["kind"] == UNIVERSITY:
        if is_university is None:
            from .domains import is_university
        if not is_university(url):
            return {**label, "kind": f"unproven: {label['kind']}",
                    "trust_why": f"address is not a university address: {site(url)}"}
    where = f"{title}\n{url}\n{text}"
    for part in ("who", "expertise"):
        ok, reason = quote_on_page(label.get(part) or "", where, MIN_PROOF_WORDS)
        if not ok and part == "who" and name_in_address(label.get("who") or "", url):
            ok = True
        if not ok:
            return {**label, "kind": f"unproven: {label['kind']}", "trust_why": f"{part} not proven: {reason}"}
    if label.get("purpose") != PURPOSES[0]:
        return {**label, "kind": f"unproven: {label['kind']}",
                "trust_why": f"purpose is {label.get('purpose') or 'not given'!r}, not {PURPOSES[0]!r}"}
    return {**label, "trust_why": "proven"}


def verify_rules(guide: dict, pages: dict[str, str]) -> tuple[dict, list[dict], list[dict]]:
    """The reliability loop. `pages` maps each address to the page text that was really fetched.

    For each rule:
      1. each evidence item must name a source that was really shown (else: invented source), its quote must be
         on that page (else: invented quote), at least MIN_QUOTE_WORDS long, and from a trusted kind of source.
         An item that fails is removed.
      2. the items left must come from MIN_SOURCES or more sources with different content (copy_groups),
         or the rule is discarded. Pages that copy each other count once, whoever publishes them.
      3. the rule must answer one of the questions asked (guide["questions"]), or it is discarded.
    Returns (the guide with only kept rules, the discarded rules with why, the removed evidence with why).
    Call shape_problems first: this function expects a guide with the right shape.
    """
    by_id = {s["id"]: s for s in guide["sources"]}
    group = copy_groups({s["url"]: pages.get(s["url"], "") for s in guide["sources"]})
    asked = range(1, len(guide.get("questions", [])) + 1)
    kept_guide = copy.deepcopy(guide)
    dropped, removed = [], []
    for section, rules in guide["rules"].items():
        kept = []
        for r in rules:
            good = []
            for e in r["evidence"]:
                src = by_id.get(e["source"])
                if src is None:
                    ok, reason = False, "invented source (never shown to the model)"
                else:
                    ok, reason = quote_on_page(e["quote"], pages.get(src["url"], ""))
                    if ok and src.get("kind") not in TRUSTED_KINDS:
                        ok, reason = False, f"untrusted source ({src.get('kind') or 'no kind'})"
                if ok:
                    good.append(e)
                else:
                    removed.append({"section": section, "rule": r["rule"], **e, "why": reason})
            sources = {group[by_id[e["source"]]["url"]] for e in good}
            answers = [n for n in r.get("answers", []) if n in asked]
            if len(sources) < MIN_SOURCES:
                dropped.append({"section": section, "rule": r["rule"],
                                "why": f"backed by {len(sources)} trusted source(s) with different content and real "
                                       f"quotes, needs {MIN_SOURCES}"})
            elif not answers:
                dropped.append({"section": section, "rule": r["rule"], "why": "answers none of the questions asked"})
            else:
                kept.append({**r, "evidence": good, "answers": answers})
        kept_guide["rules"][section] = kept
    return kept_guide, dropped, removed


def check_guide(guide: dict, pages: dict[str, str]) -> dict:
    """All checks on a guide draft. Returns the checked guide: only what passed, plus what was discarded and why.

    The checked guide lists only sources that back a kept rule; unused sources are removed.
    Raises ValueError when the guide's shape is wrong.
    """
    problems = shape_problems(guide)
    if problems:
        raise ValueError("; ".join(problems))
    kept, dropped, removed = verify_rules(guide, pages)
    used = {e["source"] for rules in kept["rules"].values() for r in rules for e in r["evidence"]}
    return {**kept, "sources": [s for s in kept["sources"] if s["id"] in used],
            "discarded_rules": dropped, "removed_evidence": removed}

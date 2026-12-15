"""Full pages for the label step: download each page ourselves (author box, byline, author tag), then pick the
parts about the author by meaning, and show those to the labeller."""
import httpx

from agent.checks import prove_label
from agent.fullpage import ABOUT_QUESTION, download_full_pages, pick_about_author
from agent.labels import label_sources
from conftest import fetcher

SITE = "https://advice.example"

FULL = """<html><head><title>How to ask for a reference</title>
<meta name="author" content="Jane Smith"><meta property="og:site_name" content="Advice Weekly"></head>
<body><header>Advice Weekly | Careers</header><article><h1>How to ask for a reference</h1>
<p>Ask at least three weeks before the deadline, and give the professor your CV and the program details.</p>
<p>Most professors receive many requests every term, so a clear and early email makes their work easier.</p>
</article><footer><p>Jane Smith is a career adviser at Example University.</p></footer></body></html>"""


def site_with_full_page(web):
    web[SITE + "/robots.txt"] = httpx.Response(404)
    web[SITE + "/tips"] = httpx.Response(200, headers={"content-type": "text/html"}, text=FULL)


def a_run(*urls):
    return {"pages": {u: {"title": "Tips", "text": "Tavily text: ask three weeks before the deadline."} for u in urls}}


# --- step A: download ---

def test_the_full_text_author_tag_and_site_name_are_saved(web):
    site_with_full_page(web)
    run = a_run(SITE + "/tips")
    download_full_pages(run, fetcher(web))
    p = run["pages"][SITE + "/tips"]
    assert p["author"] == "Jane Smith"
    assert p["site_name"] == "Advice Weekly"
    assert "career adviser at Example University" in p["full_text"]           # the footer is kept
    assert p["text"].startswith("Tavily text")                                 # Tavily's text is not changed


def test_a_failed_or_blocked_download_keeps_tavily_text_and_goes_on(web):
    site_with_full_page(web)
    web["https://closed.example/robots.txt"] = httpx.Response(200, text="User-agent: *\nDisallow: /")
    run = a_run("https://gone.example/a", "https://closed.example/b", SITE + "/tips")
    notes = download_full_pages(run, fetcher(web))
    assert "full_text" not in run["pages"]["https://gone.example/a"]
    assert "full_text" not in run["pages"]["https://closed.example/b"]
    assert run["pages"][SITE + "/tips"]["author"] == "Jane Smith"
    assert len(notes) == 2


def test_an_http_page_is_not_downloaded(web):
    web["http://plain.example/robots.txt"] = httpx.Response(404)
    web["http://plain.example/a"] = httpx.Response(200, headers={"content-type": "text/html"}, text=FULL)
    run = a_run("http://plain.example/a")
    download_full_pages(run, fetcher(web))
    assert web.calls["http://plain.example/a"] == 0
    assert "full_text" not in run["pages"]["http://plain.example/a"]


def test_visible_text_keeps_what_a_reader_sees_and_drops_code():
    from agent.fetch import visible_text
    html = ("<!-- built by a tool --><html><head><title>T</title><script>var x = 1;</script></head><body>"
            "<p>Ask <b>early</b>.</p><svg><script>evil()</script></svg><style>p {}</style>"
            "<footer>By <a href='/jane'>Jane Smith</a>, career adviser</footer><!-- hidden note --></body></html>")
    text = visible_text(html)
    assert "Ask early." in text.splitlines()                         # inline parts stay in one sentence
    assert "By Jane Smith, career adviser" in text.splitlines()       # each block is its own line
    assert "var x" not in text and "evil" not in text and "hidden note" not in text and "p {}" not in text


# --- step B: pick the parts about the author, by meaning ---

class FakeEmbedder:
    """A piece about the author points one way, every other piece another way. Records what it was asked."""

    def __init__(self, fail=False):
        self.fail, self.documents, self.queries = fail, [], []

    def _vec(self, text):
        return [1.0, 0.0] if ("adviser" in text or text == ABOUT_QUESTION) else [0.0, 1.0]

    def embed_documents(self, texts):
        if self.fail:
            raise RuntimeError("embedding service down")
        self.documents += texts
        return [self._vec(t) for t in texts]

    def embed_query(self, text):
        if self.fail:
            raise RuntimeError("embedding service down")
        self.queries.append(text)
        return self._vec(text)


def long_page():
    filler = [f"Tip number {i}: write clearly and give the details early in the message. " * 8 for i in range(10)]
    filler[3] = "Ann Lee is a career adviser who has read thousands of student emails. " * 8
    filler[7] = "Ann Lee also trains new advisers in the career office. " * 8
    return "\n".join(filler)


def test_the_pieces_closest_in_meaning_are_picked_at_most_4_in_page_order():
    text = long_page()
    picked, note = pick_about_author({1: text}, FakeEmbedder(), k=4, size=600, overlap=100)
    parts = picked[1]
    assert 1 <= len(parts) <= 4 and note == ""
    assert all("adviser" in p for p in parts)
    assert [text.index(p) for p in parts] == sorted(text.index(p) for p in parts)


def test_a_short_page_is_used_whole_without_an_embedding_call():
    emb = FakeEmbedder()
    picked, _ = pick_about_author({1: "A short page by Ann Lee."}, emb, size=600, overlap=100)
    assert picked[1] == ["A short page by Ann Lee."]
    assert emb.documents == [] and emb.queries == []


def test_when_embedding_fails_the_start_and_end_of_the_page_are_used():
    text = long_page()
    picked, note = pick_about_author({1: text}, FakeEmbedder(fail=True), size=600, overlap=100)
    assert "embedding failed" in note
    assert picked[1][0] == text[:600] and picked[1][-1] == text[-600:]


# --- step C: what the label step sees, and the proof check ---

class RecordingModel:
    def __init__(self):
        self.prompts = []

    def with_structured_output(self, schema, include_raw):
        return self

    def batch(self, prompts, return_exceptions=False):
        from agent.labels import Labels
        self.prompts += prompts
        return [{"parsed": Labels(labels=[]), "raw": "raw"} for _ in prompts]


def test_the_label_prompt_has_the_author_tag_site_name_and_picked_parts():
    run = {"pages": {SITE + "/tips": {"title": "Tips", "text": "Ask early.", "author": "Jane Smith",
                                     "site_name": "Advice Weekly", "full_text": long_page()}}}
    model = RecordingModel()
    label_sources(run, model=model, embedder=FakeEmbedder())
    prompt = model.prompts[0]
    assert "Jane Smith" in prompt and "Advice Weekly" in prompt
    assert "Ann Lee is a career adviser" in prompt


class LabellingModel(RecordingModel):
    def __init__(self, who):
        super().__init__()
        self.who = who

    def batch(self, prompts, return_exceptions=False):
        from agent.labels import Labels, PageLabel
        lab = PageLabel(id=1, kind="expert writing from own experience", who=self.who,
                        expertise="career adviser at Example University", purpose="to help the reader", why="x")
        return [{"parsed": Labels(labels=[lab]), "raw": "raw"} for _ in prompts]


def test_a_name_from_the_author_tag_passes_the_proof_check_and_an_invented_one_fails():
    # Tavily's text names no one; the author tag and the full page's footer do
    run = {"pages": {SITE + "/tips": {"title": "Tips", "text": "Ask early.", "author": "Jane Smith",
                                     "site_name": "Advice Weekly",
                                     "full_text": "Ask early.\nJane Smith is a career adviser at Example University."}}}
    labels, _, _ = label_sources(run, model=LabellingModel("Jane Smith"), embedder=FakeEmbedder())
    assert labels[1]["trust_why"] == "proven"
    labels, _, _ = label_sources(run, model=LabellingModel("Maria Gonzalez"), embedder=FakeEmbedder())
    assert labels[1]["trust_why"].startswith("who not proven")


def test_the_proof_check_still_works_on_its_own():
    label = {"kind": "expert writing from own experience", "who": "Jane Smith", "expertise": "career adviser",
             "purpose": "to help the reader"}
    assert prove_label(label, SITE + "/tips", "Tips", "Jane Smith is a career adviser.")["trust_why"] == "proven"

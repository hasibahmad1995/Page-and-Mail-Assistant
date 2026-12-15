"""Full pages for the label step.

Tavily sends only a page's main text: the byline, the author box and the footer are cut out, and that is where
sites say who wrote a page. So before labelling:
  A. download_full_pages: our own safe fetcher downloads each page again (all security checks, robots.txt), and
     keeps all its visible text, plus the author and site name written in the page's code (meta tags, schema.org).
     A failed download keeps Tavily's text, and the run goes on.
  B. pick_about_author: split each page into pieces and keep the few whose meaning is closest to ABOUT_QUESTION.
     Closeness is measured with embeddings (numbers that stand for a text's meaning), not with a word list, so it
     works for any wording.
"""
import math
from concurrent.futures import ThreadPoolExecutor

from .fetch import FetchFailed, FetchSkipped
from .guide import windows

ABOUT_QUESTION = "Who wrote this page, what is their job or expertise, and who publishes this site?"
PICK = 4                # pieces kept per page
PIECE = 600             # characters per piece
PIECE_OVERLAP = 100     # so a sentence across a cut is whole in one piece
WORKERS = 6             # pages downloaded at the same time


def download_full_pages(run: dict, fetcher, workers: int = WORKERS) -> list[str]:
    """Adds full_text, author and site_name to each page of the run that downloads. Returns notes on the rest."""
    urls = list(run["pages"])

    def one(url):
        try:
            return url, fetcher.full(url), None
        except (FetchSkipped, FetchFailed) as e:
            return url, None, str(e)
        except Exception as e:                                   # noqa: BLE001  one page must not stop the run
            return url, None, f"{type(e).__name__}: {e}"

    notes = []
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for url, got, why in pool.map(one, urls):
            if got:
                run["pages"][url].update(got)
            else:
                notes.append(f"full page not downloaded, Tavily's text is used: {why}")
    return notes


def _cosine(a, b) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    size = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return dot / size if size else 0.0


def pick_about_author(texts: dict, embedder=None, k: int = PICK, size: int = PIECE,
                      overlap: int = PIECE_OVERLAP) -> tuple[dict, str]:
    """texts: {page number: text}. Returns ({page number: [picked pieces, in page order]}, note).
    A page that fits in one piece is used whole. All pieces of all pages go to the embedding model in one call.
    If embedding fails, each long page gives its first and last piece instead (bylines and author boxes are
    usually there), and the note says so.
    """
    picked, long_pages = {}, {}
    for i, text in texts.items():
        parts = windows(text, size=size, overlap=overlap)
        if len(parts) <= 1:
            picked[i] = parts
        else:
            long_pages[i] = parts
    if not long_pages:
        return picked, ""
    try:
        if embedder is None:
            from .llm import make_embedder
            embedder = make_embedder()
        flat = [p for parts in long_pages.values() for p in parts]
        vectors = embedder.embed_documents(flat)
        question = embedder.embed_query(ABOUT_QUESTION)
    except Exception as e:                                       # noqa: BLE001
        for i in long_pages:
            picked[i] = [texts[i][:size], texts[i][-size:]]
        return picked, f"embedding failed ({type(e).__name__}), the start and end of each page are used"
    n = 0
    for i, parts in long_pages.items():
        scores = [_cosine(vectors[n + j], question) for j in range(len(parts))]
        n += len(parts)
        best = sorted(range(len(parts)), key=lambda j: scores[j], reverse=True)[:k]
        picked[i] = [parts[j] for j in sorted(best)]
    return picked, ""

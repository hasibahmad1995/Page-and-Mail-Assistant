"""The tools the model can ask for. The model only writes the request; our code runs it."""
from langchain_core.tools import tool

from . import config
from .safety import fence
from .search import Search, SearchFailed


def make_search_tool(searcher=None, max_pages: int = config.MAX_PAGES):
    """A search tool for one research run, and the pages it sent: {url: {"title", "text"}}.

    It remembers the pages it already sent, so each page is read once. It keeps at most max_pages pages per
    question; after that it sends no new pages for that question and tells the model to move on. The whole page is kept so the run can be
    saved: the later steps read it and the quote check needs its exact text. The model only sees the first
    config.PREVIEW characters of each page: enough to decide what to search next.
    """
    searcher = searcher or Search()
    pages: dict[str, dict] = {}
    seen = pages.keys()
    per_question: dict[int, int] = {}

    @tool
    def search(question: int, query: str) -> dict:
        """Search the web. Returns up to 5 pages, each with its title, address (url) and the start of its text.

        question: the number of the question this search is for (1 = the first question; a question you add
        gets the next number).
        Write the query the way a person would type it into a search engine.
        Pages you already received are not sent again; they are listed under "already_sent".
        """
        try:
            got = searcher(query)
        except SearchFailed as e:
            return {"error": str(e)}
        room = max_pages - per_question.get(question, 0)
        new = [r for r in got["results"] if r["url"] not in seen][: max(room, 0)]
        per_question[question] = per_question.get(question, 0) + len(new)
        repeats = [r["url"] for r in got["results"] if r["url"] in seen]
        for r in new:
            pages[r["url"]] = {"title": r["title"], "text": r["text"]}
        shown = [{**r, "text": fence(r["text"][: config.PREVIEW])} for r in new]
        notes = list(got.get("notes", []))
        if per_question[question] >= max_pages:
            notes.append(f"page limit reached for question {question} ({max_pages} pages): "
                         "do not search for it again; go to the next question")
        return {"results": shown, "already_sent": repeats, "notes": notes}

    return search, pages

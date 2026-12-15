"""One live check: a real search (Tavily uses 1 credit) and a real page fetch. Prints no key.

Run: .venv/Scripts/python smoke.py "your search words"
"""
import sys

from agent.fetch import Fetcher, FetchFailed, FetchSkipped
from agent.search import Search, SearchFailed

query = sys.argv[1] if len(sys.argv) > 1 else "how to ask a professor for a reference letter email"
try:
    got = Search()(query)
except SearchFailed as e:
    sys.exit(f"search failed: {e}")

print(f"engine: {got['engine']}   results: {len(got['results'])}")
for note in got["notes"]:
    print("note:", note)
for r in got["results"]:
    print(f"- {r['url']}\n  {r['title'][:80]!r}, {len(r['text'])} characters of text")

if got["results"]:
    url = got["results"][0]["url"]
    try:
        page = Fetcher()(url)
        print(f"\nfetch {url}: {len(page['text'])} characters, starts: {page['text'][:150]!r}")
    except (FetchSkipped, FetchFailed) as e:
        print(f"\nfetch {url}: {type(e).__name__}: {e}")

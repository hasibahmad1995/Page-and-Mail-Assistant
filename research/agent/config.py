"""Settings for the research test.

The keys come from research/.env. Code reads them only when it calls a service and never prints them.
"""
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

TAVILY_URL = "https://api.tavily.com/search"
SEARXNG_URL = os.getenv("SEARXNG_URL", "http://localhost:8888")
STATE_FILE = ROOT / "data" / "search_state.json"     # remembers "Tavily is out of credits until ..."

SAFE_BROWSING_URL = "https://safebrowsing.googleapis.com/v4/threatMatches:find"

USER_AGENT = "PageMailResearch/0.1"   # the name robots.txt rules are matched against
MAX_RESULTS = 5                       # pages per search
MAX_PAGES = 5                         # pages kept per question
MAX_TEXT = 500_000                    # characters kept per page: in practice the whole page
MAX_BYTES = 2_000_000                 # a download stops after 2 MB (counted after unpacking)
PAGE_TIME = 30                        # seconds a whole page download may take
PREVIEW = 3_000                       # characters of each page the search agent sees
WINDOW = 20_000                       # the answer step reads a long page in windows of this many characters
OVERLAP = 1_000                       # each window repeats this many characters of the one before
SEARXNG_GAP = 2.0                     # seconds between two SearXNG searches
TIMEOUT = 20                          # seconds per web request (the wait between pieces of data)
MAX_REDIRECTS = 5


def tavily_key() -> str:
    return os.getenv("TAVILY_API_KEY", "")


def safe_browsing_key() -> str:
    return os.getenv("SAFE_BROWSING_API_KEY", "")

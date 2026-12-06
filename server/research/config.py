"""Settings for web research: searching, downloading pages, and the saved guides.

The keys come from server/.env (TAVILY_API_KEY, SAFE_BROWSING_API_KEY). Code reads them only when it calls a
service and never prints them. Without them, emails are still written, without advice from the web.
"""
import os
from pathlib import Path

from dotenv import load_dotenv

SERVER = Path(__file__).resolve().parent.parent
DATA = SERVER / "data"                                # git-ignored
load_dotenv(SERVER / ".env")

TAVILY_URL = "https://api.tavily.com/search"
SEARXNG_URL = os.getenv("SEARXNG_URL", "http://localhost:8888")
STATE_FILE = DATA / "search_state.json"              # remembers "Tavily is out of credits until ..."
GUIDES_DB = DATA / "guides.db"

SAFE_BROWSING_URL = "https://safebrowsing.googleapis.com/v4/threatMatches:find"

USER_AGENT = "PageMailResearch/0.1"   # the name robots.txt rules are matched against
MAX_RESULTS = 5                       # pages per search
MAX_PAGES = 5                         # pages kept per question
MAX_TEXT = 500_000                    # characters kept per page: in practice the whole page
MAX_BYTES = 2_000_000                 # a download stops after 2 MB (counted after unpacking)
PAGE_TIME = 30                        # seconds a whole page download may take
PREVIEW = 3_000                       # characters of each page the search agent sees
READ = 12_000                         # characters of each page the advice step reads
SEARXNG_GAP = 2.0                     # seconds between two SearXNG searches
TIMEOUT = 20                          # seconds per web request (the wait between pieces of data)
MAX_REDIRECTS = 5


def tavily_key() -> str:
    return os.getenv("TAVILY_API_KEY", "")


def safe_browsing_key() -> str:
    return os.getenv("SAFE_BROWSING_API_KEY", "")


def keys_ready() -> bool:
    """Research needs the Safe Browsing key: every address is checked, and without it nothing passes.
    Without a Tavily key, search.py tries SearXNG and then stops with a message."""
    return bool(safe_browsing_key())

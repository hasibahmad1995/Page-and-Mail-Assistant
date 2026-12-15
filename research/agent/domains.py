"""Is a web address a university's? Code checks the address itself, because a page can write any name in its
text, but it cannot fake the address it is on.

An address counts as a university's when:
  1. it ends in an academic ending that only registered institutions can get: .edu (US), or .ac.<country> and
     .edu.<country> (e.g. .ac.uk, .edu.au), or
  2. its site is in the public university list (Hipo "university-domains-list", about 10,000 universities),
     which covers universities on ordinary endings such as ugent.be. get_lists.py downloads it.
"""
import re
from functools import lru_cache
from urllib.parse import urlsplit

from .config import ROOT

LIST_FILE = ROOT / "data" / "university_domains.txt"
LIST_URL = "https://raw.githubusercontent.com/Hipo/university-domains-list/master/world_universities_and_domains.json"
ACADEMIC_ENDING = re.compile(r"(\.edu|\.(ac|edu)\.[a-z]{2})$")


@lru_cache(maxsize=1)
def university_domains() -> frozenset[str]:
    if not LIST_FILE.exists():
        raise FileNotFoundError(f"{LIST_FILE.name} is missing: run 'python get_lists.py' once")
    return frozenset(line.strip() for line in LIST_FILE.read_text(encoding="utf-8").splitlines() if line.strip())


def is_university(url: str, domains=None) -> bool:
    host = (urlsplit(url).hostname or "").lower().rstrip(".")
    if ACADEMIC_ENDING.search(host):
        return True
    domains = university_domains() if domains is None else domains
    parts = host.split(".")
    return any(".".join(parts[i:]) in domains for i in range(len(parts) - 1))    # careers.ugent.be -> ugent.be

"""Download the public university list once, into data/ (git-ignored). Run: python get_lists.py"""
import httpx

from agent.domains import LIST_FILE, LIST_URL

r = httpx.get(LIST_URL, timeout=60)
r.raise_for_status()
domains = sorted({d.strip().lower() for uni in r.json() for d in uni.get("domains", []) if d.strip()})
LIST_FILE.parent.mkdir(parents=True, exist_ok=True)
LIST_FILE.write_text("\n".join(domains) + "\n", encoding="utf-8")
print(f"saved {len(domains)} university addresses to {LIST_FILE}")

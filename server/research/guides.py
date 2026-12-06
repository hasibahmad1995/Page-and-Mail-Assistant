"""The saved guides: what web research found for each kind of email, so the next request of that kind reuses it.

One SQLite file (server/data/guides.db, git-ignored). It starts empty and grows as users ask for emails.
Each row is one guide:
  topic   "email" (how to write one kind of email) or "natural" (how writing sounds human; one row, for the paid writer)
  kind    one line that names the kind of email, e.g. "a thank-you email after a job interview"
  advice  JSON list: [{"section": "content" or "tone", "text": "...", "sources": [url, ...]}]
  sources JSON list: [{"url", "title"}] of the pages the advice came from
  made    the date the research ran (YYYY-MM-DD)
A guide older than MAX_AGE_DAYS is still used, and researched again in the background to replace it.
"""
import json
import sqlite3
from datetime import date
from pathlib import Path

from . import config

MAX_AGE_DAYS = 90
NATURAL = "natural"
EMAIL = "email"


def connect(path: Path | str = config.GUIDES_DB) -> sqlite3.Connection:
    """Opens the database, and makes the file and the table the first time."""
    if str(path) != ":memory:":
        Path(path).parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.execute("""CREATE TABLE IF NOT EXISTS guides (
                    id INTEGER PRIMARY KEY,
                    topic TEXT NOT NULL,
                    kind TEXT NOT NULL,
                    advice TEXT NOT NULL,
                    sources TEXT NOT NULL,
                    made TEXT NOT NULL)""")
    db.commit()
    return db


def _guide(row) -> dict | None:
    if row is None:
        return None
    return {"id": row["id"], "topic": row["topic"], "kind": row["kind"], "advice": json.loads(row["advice"]),
            "sources": json.loads(row["sources"]), "made": row["made"]}


def kinds(db) -> list[dict]:
    """Every saved email kind: [{"id", "kind"}], oldest first, for the AI to pick from."""
    return [{"id": r["id"], "kind": r["kind"]}
            for r in db.execute("SELECT id, kind FROM guides WHERE topic = ? ORDER BY id", (EMAIL,))]


def get(db, guide_id: int) -> dict | None:
    return _guide(db.execute("SELECT * FROM guides WHERE id = ?", (guide_id,)).fetchone())


def natural(db) -> dict | None:
    """The one guide on how writing sounds human, or None before the first paid email has researched it."""
    return _guide(db.execute("SELECT * FROM guides WHERE topic = ? ORDER BY id DESC", (NATURAL,)).fetchone())


def save(db, topic: str, kind: str, advice: list[dict], sources: list[dict], made: date | None = None,
         replace: int | None = None) -> int:
    """Saves a guide and returns its id. replace: the id of an old guide that this new research replaces
    (the row keeps its id, so the kind is found the same way as before)."""
    values = (topic, kind, json.dumps(advice, ensure_ascii=False), json.dumps(sources, ensure_ascii=False),
              (made or date.today()).isoformat())
    if replace is not None:
        db.execute("UPDATE guides SET topic = ?, kind = ?, advice = ?, sources = ?, made = ? WHERE id = ?",
                   (*values, replace))
        db.commit()
        return replace
    cur = db.execute("INSERT INTO guides (topic, kind, advice, sources, made) VALUES (?, ?, ?, ?, ?)", values)
    db.commit()
    return cur.lastrowid


def is_old(guide: dict, today: date | None = None) -> bool:
    return ((today or date.today()) - date.fromisoformat(guide["made"])).days > MAX_AGE_DAYS

"""Finding saved runs. Each run file is data/runs/<slug>-<date>-<time>.json; later steps add
-answers, -guide and -checked files next to it."""
import sys

from .config import ROOT
from .research import NATURAL

SLUGS = {"reference-request": "asking a professor for a reference letter",
         "job-application": "applying for a job by email to a company",
         "interview-follow-up": "a thank-you email after a job interview",
         "phd-inquiry": "a first email to a professor asking about PhD positions in their group",
         "meeting-request": "asking someone you do not know well for a short meeting",
         "natural-writing": NATURAL}


def slug_from_args(default: str = "reference-request") -> str:
    """The slug given on the command line (python step4.py natural-writing), or the default."""
    slug = sys.argv[1] if len(sys.argv) > 1 else default
    if slug not in SLUGS:
        raise SystemExit(f"unknown run type {slug!r}; use one of: {', '.join(SLUGS)}")
    return slug


def newest_run(slug: str):
    runs = sorted(p for p in (ROOT / "data" / "runs").glob(f"{slug}-*.json")
                  if not p.stem.endswith(("-guide", "-checked", "-answers", "-emails")))
    if not runs:
        raise SystemExit(f"no saved run for {slug!r}: run step3.py {slug} first")
    return runs[-1]

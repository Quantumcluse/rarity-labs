"""Filesystem locations used by the pipeline (all relative to the repository)."""

from __future__ import annotations

from pathlib import Path

PIPELINE = Path(__file__).resolve().parent.parent
ROOT = PIPELINE.parent
DATA = PIPELINE / "data"
RAW = DATA / "raw"  # large downloads, git-ignored, re-fetchable
SNAPSHOT = DATA / "snapshot"  # small extracts, committed, hashed in MANIFEST.json
CURATED = PIPELINE / "curated"
CONFIG = PIPELINE / "generator.toml"
CONTENT = ROOT / "content"
FIXTURES = CONTENT / "fixtures"
DOCS = ROOT / "docs"

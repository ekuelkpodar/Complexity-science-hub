"""Shared helpers for the Complexity Atlas data pipeline."""
from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
WORKBOOK_NAME = "Complex Systems.xlsx"
WORKBOOK_PATH = ROOT / WORKBOOK_NAME
PROCESSED_DIR = ROOT / "data" / "processed"
REPORTS_DIR = ROOT / "data" / "reports"
SUPPLEMENT_DIR = ROOT / "data" / "supplement"
SUPPLEMENT_NAME = "data/supplement"

SHEET_CONCEPTS = "Sheet1"
SHEET_MAP = "Map Originators"
SHEET_ORIGINATORS = "Concept Originators"
SHEET_PEOPLE = "People"
EXPECTED_SHEETS = [SHEET_CONCEPTS, SHEET_MAP, SHEET_ORIGINATORS, SHEET_PEOPLE]

_SPECIAL = {"ł": "l", "Ł": "L", "ø": "o", "Ø": "O", "æ": "ae", "Æ": "AE", "ß": "ss", "đ": "d", "ı": "i"}


def slugify(value: str) -> str:
    """Deterministic, ASCII-only URL slug. Same input always yields same slug."""
    text = "".join(_SPECIAL.get(ch, ch) for ch in value)
    text = unicodedata.normalize("NFKD", text)
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    text = text.lower().replace("&", " and ").replace("'", "").replace("’", "")
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "untitled"


def clean(value: Any) -> str | None:
    """Trim a cell value to a string; empty cells become None. Never alters content."""
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def prov(worksheet: str, row: int) -> dict[str, Any]:
    return {"workbook": WORKBOOK_NAME, "worksheet": worksheet, "row": row}


def sprov(filename: str, row: int) -> dict[str, Any]:
    """Provenance of a supplement CSV row (row 1 is the header)."""
    return {"workbook": SUPPLEMENT_NAME, "worksheet": filename, "row": row}


def read_supplement(filename: str) -> list[tuple[int, dict[str, str | None]]]:
    """Rows of a supplement CSV as (file row number, cleaned record)."""
    import csv

    path = SUPPLEMENT_DIR / filename
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8") as handle:
        return [(i, {k: clean(v) for k, v in rec.items()}) for i, rec in enumerate(csv.DictReader(handle), start=2)]


def sha256_of(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def is_safe_http_url(url: str | None) -> bool:
    return bool(url) and re.match(r'^https?://[^\s<>"]+$', url or "") is not None

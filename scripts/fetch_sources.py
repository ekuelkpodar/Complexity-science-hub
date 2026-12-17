#!/usr/bin/env python3
"""Network step: cache citation metadata for the non-Wikipedia sources of concept summaries.

Reads data/supplement/concept_sources.csv and, for every `source_kind` / `source_id` pair,
stores the bibliographic record the site shows as the citation of an editorial summary:

  work  `doi:<DOI>`      Crossref metadata of the originating paper or book
        `arxiv:<id>`     arXiv metadata, for works that have no DOI
  sep   `<entry slug>`   the Stanford Encyclopedia of Philosophy entry's citation meta tags

Only metadata is cached (title, authors, year, venue, publisher, link and retrieval date).
The abstract or entry text the summary paraphrases is copyrighted and is not stored or
shown; readers follow the link. Written to data/supplement/source_cache.json, which the
offline pipeline (scripts/build_content.py) reads. Entries already cached are reused;
pass --refresh to fetch everything again.

Usage: python3 scripts/fetch_sources.py [--refresh]
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

from bs4 import BeautifulSoup

from common import SUPPLEMENT_DIR, read_json, read_supplement, write_json

HEADERS = {"User-Agent": "ComplexityAtlasBuild/1.0 (static site content cache)"}
CACHE = SUPPLEMENT_DIR / "source_cache.json"
DELAY = 1.0  # seconds between requests
ATOM = "{http://www.w3.org/2005/Atom}"


def get(url: str) -> bytes | None:
    req = urllib.request.Request(url, headers=HEADERS)
    for attempt in range(6):
        try:
            with urllib.request.urlopen(req, timeout=60) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            if error.code not in (429, 500, 502, 503) or attempt == 5:
                raise
        time.sleep(5 * (attempt + 1))
    return None


def key(kind: str, source_id: str) -> str:
    return f"{kind}:{source_id}"


def clean(text: str) -> str:
    """Crossref titles may carry JATS/HTML markup and stray whitespace."""
    return " ".join(re.sub(r"<[^>]+>", "", text or "").split())


def crossref(doi: str) -> dict:
    raw = get("https://api.crossref.org/works/" + urllib.parse.quote(doi, safe="/()<>;:.-_"))
    if raw is None:
        return {"status": "missing"}
    m = json.loads(raw)["message"]
    authors = []
    for a in m.get("author", []) or m.get("editor", []):
        name = " ".join(p for p in (a.get("given"), a.get("family")) if p) or a.get("name")
        if name:
            authors.append(name)
    issued = (m.get("issued") or m.get("published") or {}).get("date-parts") or [[None]]
    container = (m.get("container-title") or [None])[0]
    title = clean((m.get("title") or [""])[0])
    subtitle = clean((m.get("subtitle") or [""])[0])
    if subtitle and subtitle.lower() not in title.lower():
        title = f"{title}: {subtitle}"
    publisher = m.get("publisher")
    if publisher:
        # Crossref sometimes runs the place of publication into the name ("…PressNew York, NY").
        publisher = re.sub(r"(?<=[a-z])[A-Z][A-Za-z .]*, [A-Z]{2}$", "", publisher).strip()
    return {
        "status": "ok",
        "title": title,
        "authors": authors,
        "year": issued[0][0],
        "venue": container,
        "publisher": publisher,
        "workType": m.get("type"),
        "url": "https://doi.org/" + m.get("DOI", doi),
    }


def arxiv(arxiv_id: str) -> dict:
    raw = get("https://export.arxiv.org/api/query?id_list=" + urllib.parse.quote(arxiv_id))
    entry = None if raw is None else ET.fromstring(raw).find(f"{ATOM}entry")
    if entry is None or entry.find(f"{ATOM}title") is None:
        return {"status": "missing"}
    return {
        "status": "ok",
        "title": " ".join(entry.findtext(f"{ATOM}title", "").split()),
        "authors": [a.findtext(f"{ATOM}name", "") for a in entry.findall(f"{ATOM}author")],
        "year": int(entry.findtext(f"{ATOM}published", "0")[:4]) or None,
        "venue": "arXiv preprint",
        "publisher": None,
        "workType": "preprint",
        "url": f"https://arxiv.org/abs/{arxiv_id}",
    }


def sep(slug: str) -> dict:
    url = f"https://plato.stanford.edu/entries/{slug}/"
    raw = get(url)
    if raw is None:
        return {"status": "missing"}
    soup = BeautifulSoup(raw.decode("utf-8"), "html.parser")
    meta = lambda name: [m.get("content", "").strip() for m in soup.find_all("meta", attrs={"name": name})]  # noqa: E731
    title = (meta("citation_title") or [""])[0]
    if not title:
        return {"status": "missing"}
    authors = [" ".join(reversed([p.strip() for p in a.split(",", 1)])) for a in meta("citation_author")]
    issued = (meta("DCTERMS.issued") or [""])[0]
    modified = (meta("DCTERMS.modified") or [""])[0]
    return {
        "status": "ok",
        "title": title,
        "authors": authors,
        "year": int(issued[:4]) if issued[:4].isdigit() else None,
        "venue": "Stanford Encyclopedia of Philosophy",
        "publisher": "Metaphysics Research Lab, Stanford University",
        "workType": "encyclopedia-entry",
        "revised": modified or None,
        "url": url,
    }


def fetch(kind: str, source_id: str) -> dict:
    if kind == "sep":
        return sep(source_id)
    if kind == "work" and source_id.startswith("doi:"):
        return crossref(source_id[4:])
    if kind == "work" and source_id.startswith("arxiv:"):
        return arxiv(source_id[6:])
    return {"status": "invalid"}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--refresh", action="store_true", help="fetch every source again")
    args = parser.parse_args()

    cache = read_json(CACHE)["sources"] if CACHE.exists() and not args.refresh else {}
    wanted = []
    for _, row in read_supplement("concept_sources.csv"):
        kind, source_id = row.get("source_kind") or "", row.get("source_id") or ""
        if kind and source_id and key(kind, source_id) not in cache and (kind, source_id) not in wanted:
            wanted.append((kind, source_id))
    print(f"{len(cache) + len(wanted)} sources, {len(wanted)} to fetch")
    today = dt.date.today().isoformat()
    for i, (kind, source_id) in enumerate(wanted, 1):
        record = fetch(kind, source_id)
        cache[key(kind, source_id)] = {"kind": kind, "id": source_id, **record, "fetched": today}
        if i % 10 == 0 or i == len(wanted):
            print(f"  {i}/{len(wanted)}")
        time.sleep(DELAY)
    statuses: dict[str, int] = {}
    for entry in cache.values():
        statuses[entry["status"]] = statuses.get(entry["status"], 0) + 1
    write_json(CACHE, {
        "note": "Citation metadata only (Crossref, arXiv, Stanford Encyclopedia of Philosophy). Abstracts and entry text are not stored.",
        "sources": dict(sorted(cache.items())),
    })
    print(f"Cached {len(cache)} {statuses}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

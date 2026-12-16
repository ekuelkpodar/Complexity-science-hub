#!/usr/bin/env python3
"""Network step: cache the lead section of Wikipedia articles used by the site.

Reads each article page once (the API endpoints are often rate-limited from shared
build networks) and keeps the canonical title, page and revision ids, short description,
disambiguation flag and the plain-text lead paragraphs. Collects article titles from
  - data/supplement/concept_content.csv (`wikipedia_title`),
  - data/supplement/person_links.csv (`wikipedia_title`),
  - the recorded Wikipedia URL of every concept that has a content row (to detect links needing correction),
and stores, per requested title, what the MediaWiki API returns: the resolved
title, page id, revision id, short description, whether it is a disambiguation
page and the plain-text lead paragraphs. Written to data/supplement/wikipedia_cache.json,
which the offline pipeline (scripts/build_content.py) reads. Titles already cached are
reused; pass --refresh to fetch everything again.

The text is Wikipedia content under CC BY-SA 4.0 and is always shown with attribution.

Usage: python3 scripts/fetch_wikipedia.py [--refresh] [--titles "A|B"]
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import time
import urllib.error
import urllib.parse
import urllib.request
import re

from bs4 import BeautifulSoup

from common import PROCESSED_DIR, SUPPLEMENT_DIR, read_json, read_supplement, write_json

SITE = "https://en.wikipedia.org/wiki/"
PREFIX = SITE
HEADERS = {"User-Agent": "ComplexityAtlasBuild/1.0 (static site content cache)"}
CACHE = SUPPLEMENT_DIR / "wikipedia_cache.json"
DELAY = 1.0  # seconds between page requests


def title_from_url(url: str) -> str | None:
    if not url or not url.startswith(PREFIX):
        return None
    return urllib.parse.unquote(url[len(PREFIX):].split("#")[0]).replace("_", " ")


def request(title: str) -> str | None:
    """HTML of the article page for `title` (redirects followed by the wiki), or None if there is no such article."""
    url = SITE + urllib.parse.quote(title.replace(" ", "_"), safe="()_,'-.:")
    req = urllib.request.Request(url, headers=HEADERS)
    for attempt in range(10):
        try:
            with urllib.request.urlopen(req, timeout=60) as response:
                return response.read().decode("utf-8")
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            if error.code not in (429, 503) or attempt == 9:
                raise
            time.sleep(min(90, int(error.headers.get("retry-after") or 5 * (attempt + 1))))
    raise RuntimeError("unreachable")


def config(html: str, key: str):
    match = re.search(r'"%s":("(?:[^"\\]|\\.)*"|-?\d+|null|true|false)' % key, html)
    return json.loads(match.group(1)) if match else None


def lead(soup: BeautifulSoup) -> str:
    """Plain text of the lead paragraphs (before the first section heading), without footnote markers."""
    body = soup.select_one("#mw-content-text .mw-parser-output")
    if body is None:
        return ""
    first = next((c for c in body.children if getattr(c, "name", None)), None)
    if first is not None and first.name == "section":
        body = first  # Parsoid output wraps the lead in the first <section>
    paragraphs: list[str] = []
    for child in body.children:
        name = getattr(child, "name", None)
        if name is None:
            continue
        classes = child.get("class") or []
        if name in ("h2", "h3") or "mw-heading" in classes or child.find(["h2"], recursive=False):
            break
        if name != "p" and paragraphs and child.select_one(".mwe-math-element, math"):
            paragraphs[-1] += " [equation omitted — see the article]"
            continue
        if name != "p" or "mw-empty-elt" in classes:
            continue
        for junk in child.select("sup.reference, sup.noprint, span.noprint, style, .mw-ref, .Inline-Template"):
            junk.decompose()
        text = re.sub(r"\s+", " ", child.get_text()).strip()
        text = re.sub(r"\s+([,.;:])", r"\1", text)
        if text:
            paragraphs.append(text)
    return "\n".join(paragraphs)


def entry(title: str, today: str) -> dict:
    html = request(title)
    if html is None or config(html, "wgArticleId") in (None, 0):
        return {"status": "missing", "fetched": today}
    soup = BeautifulSoup(html, "html.parser")
    resolved = (config(html, "wgPageName") or title).replace("_", " ")
    cat_match = re.search(r'"wgCategories":(\[[^\]]*\])', html)
    categories = json.loads(cat_match.group(1)) if cat_match else []
    disambiguation = any("isambiguation pages" in c for c in categories) or soup.select_one("#disambigbox, .dmbox-disambig") is not None
    short = soup.select_one(".shortdescription")
    redirected = config(html, "wgRedirectedFrom")
    status = "disambiguation" if disambiguation else ("redirect" if redirected else "ok")
    return {
        "status": status,
        "title": resolved,
        "pageId": config(html, "wgArticleId"),
        "revisionId": config(html, "wgCurRevisionId"),
        "description": short.get_text().strip() if short else None,
        "extract": lead(soup),
        "url": PREFIX + urllib.parse.quote(resolved.replace(" ", "_"), safe="()_,'-.:/"),
        "fetched": today,
    }


def save(cache: dict) -> None:
    write_json(CACHE, {
        "source": SITE,
        "license": "Text from Wikipedia, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)",
        "pages": dict(sorted(cache.items())),
    })


def fetch(titles: list[str], cache: dict) -> None:
    today = dt.date.today().isoformat()
    for i, title in enumerate(titles, 1):
        cache[title] = entry(title, today)
        if i % 20 == 0 or i == len(titles):
            save(cache)
            print(f"  {i}/{len(titles)}", flush=True)
        time.sleep(DELAY)


def wanted_titles() -> list[str]:
    titles: set[str] = set()
    for _, row in read_supplement("concept_content.csv"):
        if row.get("wikipedia_title"):
            titles.add(row["wikipedia_title"])
    for _, row in read_supplement("person_links.csv"):
        if row.get("wikipedia_title"):
            titles.add(row["wikipedia_title"])
    concepts_path = PROCESSED_DIR / "concepts.json"
    with_content = {row.get("concept") for _, row in read_supplement("concept_content.csv")}
    if concepts_path.exists():
        for concept in read_json(concepts_path):
            if concept["name"] not in with_content:
                continue
            for ref in concept["references"]:
                t = title_from_url(ref["url"]) if ref["kind"] == "wikipedia-article" else None
                if t:
                    titles.add(t)
    return sorted(titles)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--titles", help="Extra titles to look up, separated by |")
    args = parser.parse_args()
    cache = {} if args.refresh or not CACHE.exists() else read_json(CACHE).get("pages", {})
    titles = wanted_titles() + ([t for t in args.titles.split("|") if t] if args.titles else [])
    todo = [t for t in dict.fromkeys(titles) if t not in cache]
    print(f"{len(titles)} titles, {len(todo)} to fetch")
    fetch(todo, cache)
    save(cache)
    summary: dict[str, int] = {}
    for page in cache.values():
        summary[page["status"]] = summary.get(page["status"], 0) + 1
    print("Cached", len(cache), summary)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

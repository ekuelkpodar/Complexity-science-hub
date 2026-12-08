#!/usr/bin/env python3
"""Optional, network-dependent check of concept Wikipedia URLs.

Asks the public MediaWiki API whether each linked article title exists.
Results are written to data/reports/url_check.json; rerun import_excel.py
afterwards to carry the statuses into concepts.json. The site builds and works
without this step (statuses then stay "unchecked").

Results already in the report are reused; delete the report to recheck everything.

Usage: python3 scripts/check_urls.py
"""
from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request

from common import PROCESSED_DIR, REPORTS_DIR, read_json, write_json

API = "https://en.wikipedia.org/w/api.php"
PREFIX = "https://en.wikipedia.org/wiki/"
HEADERS = {"User-Agent": "url-existence-check/1.0 (static site build script)"}


def query(titles: list[str]) -> dict:
    params = urllib.parse.urlencode(
        {"action": "query", "format": "json", "formatversion": "2", "redirects": "1",
         "prop": "pageprops", "ppprop": "disambiguation", "titles": "|".join(titles)}
    )
    request = urllib.request.Request(f"{API}?{params}", headers=HEADERS)
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.load(response)["query"]
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == 5:
                raise
            time.sleep(10 * (attempt + 1))
    raise RuntimeError("unreachable")


def main() -> int:
    concepts = read_json(PROCESSED_DIR / "concepts.json")
    urls = sorted({ref["url"] for c in concepts for ref in c["references"] if ref["url"].startswith(PREFIX)})
    title_of = {url: urllib.parse.unquote(url[len(PREFIX):]).replace("_", " ") for url in urls}
    # Earlier results are reused, so a rerun only asks about URLs not yet checked.
    report_path = REPORTS_DIR / "url_check.json"
    previous = read_json(report_path).get("results", {}) if report_path.exists() else {}
    results: dict[str, dict] = {url: previous[url] for url in urls if url in previous}
    items = [(url, title) for url, title in title_of.items() if url not in results]
    for start in range(0, len(items), 50):
        batch = items[start:start + 50]
        data = query([title for _, title in batch])
        normalized = {n["from"]: n["to"] for n in data.get("normalized", [])}
        redirects = {r["from"]: r["to"] for r in data.get("redirects", [])}
        pages = {p["title"]: p for p in data.get("pages", [])}
        for url, title in batch:
            step = normalized.get(title, title)
            final = redirects.get(step, step)
            page = pages.get(final)
            if page is None or page.get("missing") or page.get("invalid"):
                status = "missing"
            elif "disambiguation" in page.get("pageprops", {}):
                status = "disambiguation"
            elif step in redirects:
                status = "redirect"
            else:
                status = "ok"
            results[url] = {"status": status, "resolvedTitle": None if status == "missing" else final}
        time.sleep(1.5)
    summary: dict[str, int] = {}
    for r in results.values():
        summary[r["status"]] = summary.get(r["status"], 0) + 1
    write_json(REPORTS_DIR / "url_check.json", {"source": API, "checked": len(results), "summary": summary, "results": results})
    print("Checked", len(results), "URLs:", summary)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

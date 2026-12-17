#!/usr/bin/env python3
"""Offline step: build data/processed/content.json from the editorial content files.

Inputs (all in data/supplement/):
  concept_content.csv   concept, wikipedia_title, summary, diagram, people, originator_note
  concept_sources.csv   concept, source_kind, source_id, summary, diagram, people, originator_note
                        (for concepts with no usable Wikipedia article: the summary paraphrases the
                        originating work's published abstract or description, or a Stanford
                        Encyclopedia of Philosophy entry; never both files for one concept)
  person_links.csv      name, wikipedia_title
  wikipedia_cache.json  written by scripts/fetch_wikipedia.py (network step)
  source_cache.json     written by scripts/fetch_sources.py (network step; citation metadata only)

For every concept row it attaches
  - the editorial summary (unverified; labelled on the site),
  - the Wikipedia article it is grounded in, with the cached lead text for attribution,
    or, for concept_sources.csv rows, the citation of the work or encyclopedia entry,
  - a link correction when the recorded workbook/supplement link does not resolve to that article,
  - an optional canonical diagram key,
  - the originators to show with verified Wikipedia links,
  - an originator note, only for concepts that have none in the source data.

Nothing in concepts.json or any other workbook-derived file is changed. Any invalid row
stops the build with a message naming the file and row.
"""
from __future__ import annotations

import sys
import urllib.parse

from common import PROCESSED_DIR, REPORTS_DIR, SUPPLEMENT_DIR, read_json, read_supplement, sprov, write_json

PREFIX = "https://en.wikipedia.org/wiki/"
DIAGRAMS = {
    "feedback-loop", "emergence", "hierarchy", "phase-transition", "network", "power-law", "bifurcation",
    "cellular-automaton", "black-box", "order-chaos", "attractor", "adaptive-agents", "fractal", "self-organization",
    "information-channel", "scaling", "fitness-landscape", "tipping-point", "regulation", "complexity-measure",
}
CONCEPT_FILE = "concept_content.csv"
SOURCE_FILE = "concept_sources.csv"
SOURCE_KINDS = {"work", "sep"}
PEOPLE_FILE = "person_links.csv"


def title_from_url(url: str) -> str | None:
    if not url or not url.startswith(PREFIX):
        return None
    return urllib.parse.unquote(url[len(PREFIX):].split("#")[0]).replace("_", " ")


def main() -> int:
    errors: list[str] = []
    concepts = read_json(PROCESSED_DIR / "concepts.json")
    researchers = read_json(PROCESSED_DIR / "researchers.json")
    domains = read_json(PROCESSED_DIR / "domains.json")
    cache_path = SUPPLEMENT_DIR / "wikipedia_cache.json"
    cache = read_json(cache_path)["pages"] if cache_path.exists() else {}
    source_cache_path = SUPPLEMENT_DIR / "source_cache.json"
    sources = read_json(source_cache_path)["sources"] if source_cache_path.exists() else {}
    by_name = {c["name"]: c for c in concepts}
    researcher_by_name = {r["name"]: r for r in researchers}

    def article(title: str | None, where: str) -> dict | None:
        if not title:
            return None
        page = cache.get(title)
        if page is None:
            errors.append(f"{where}: “{title}” is not in wikipedia_cache.json; run python3 scripts/fetch_wikipedia.py")
            return None
        if page["status"] in ("missing", "disambiguation"):
            errors.append(f"{where}: “{title}” is a {page['status']} page on Wikipedia")
            return None
        return page

    people: dict[str, dict] = {}
    for row_no, row in read_supplement(PEOPLE_FILE):
        where = f"{PEOPLE_FILE} row {row_no}"
        name = row.get("name")
        if not name:
            errors.append(f"{where}: missing name")
            continue
        if name in people:
            errors.append(f"{where}: duplicate person “{name}”")
            continue
        page = article(row.get("wikipedia_title"), where)
        researcher = researcher_by_name.get(name)
        people[name] = {
            "name": name,
            "researcherId": researcher["id"] if researcher else None,
            "wikipedia": None if page is None else {"title": page["title"], "url": page["url"], "description": page.get("description")},
            "provenance": sprov(PEOPLE_FILE, row_no),
        }

    content: dict[str, dict] = {}
    for row_no, row in read_supplement(CONCEPT_FILE):
        where = f"{CONCEPT_FILE} row {row_no}"
        concept = by_name.get(row.get("concept") or "")
        if concept is None:
            errors.append(f"{where}: unknown concept “{row.get('concept')}” (names must match exactly)")
            continue
        if concept["id"] in content:
            errors.append(f"{where}: duplicate row for “{concept['name']}”")
            continue
        summary = row.get("summary")
        if not summary or len(summary) < 80:
            errors.append(f"{where}: summary missing or too short")
        page = article(row.get("wikipedia_title"), where)
        if row.get("wikipedia_title") is None:
            errors.append(f"{where}: wikipedia_title is required (the summary must be grounded in an article)")
        diagram = row.get("diagram")
        if diagram and diagram not in DIAGRAMS:
            errors.append(f"{where}: unknown diagram “{diagram}”; known: {', '.join(sorted(DIAGRAMS))}")
        names = [n.strip() for n in (row.get("people") or "").split(";") if n.strip()]
        for n in names:
            if n not in people:
                errors.append(f"{where}: person “{n}” has no row in {PEOPLE_FILE}")
        note = row.get("originator_note")
        if note and concept["originatorRecordIds"]:
            errors.append(f"{where}: originator_note given, but “{concept['name']}” already has an originator note in the source data")

        correction = None
        if page is not None:
            recorded = [r for r in concept["references"] if r["kind"] == "wikipedia-article"]
            resolved = []
            for ref in recorded:
                t = title_from_url(ref["url"])
                cached = cache.get(t or "")
                resolved.append((ref, cached))
            if not any(c and c["status"] in ("ok", "redirect") and c.get("title") == page["title"] for _, c in resolved):
                first = resolved[0] if resolved else (None, None)
                ref, cached = first
                correction = {
                    "originalUrl": ref["url"] if ref else None,
                    "originalStatus": "none" if ref is None else (cached["status"] if cached else "unchecked"),
                    "originalResolvedTitle": cached.get("title") if cached else None,
                    "correctedUrl": page["url"],
                }

        content[concept["id"]] = {
            "conceptId": concept["id"],
            "summary": summary,
            "wikipedia": None if page is None else {
                "title": page["title"], "url": page["url"], "description": page.get("description"),
                "extract": page.get("extract") or "", "revisionId": page.get("revisionId"), "fetched": page["fetched"],
            },
            "source": None,
            "linkCorrection": correction,
            "diagram": diagram,
            "people": names,
            "originatorNote": note,
            "provenance": sprov(CONCEPT_FILE, row_no),
        }

    for row_no, row in read_supplement(SOURCE_FILE):
        where = f"{SOURCE_FILE} row {row_no}"
        concept = by_name.get(row.get("concept") or "")
        if concept is None:
            errors.append(f"{where}: unknown concept “{row.get('concept')}” (names must match exactly)")
            continue
        if concept["id"] in content:
            source = content[concept["id"]]["provenance"]["worksheet"]
            errors.append(f"{where}: “{concept['name']}” already has a row in {source}; give each concept one source")
            continue
        summary = row.get("summary")
        if not summary or len(summary) < 80:
            errors.append(f"{where}: summary missing or too short")
        kind, source_id = row.get("source_kind"), row.get("source_id")
        cited = None
        if kind not in SOURCE_KINDS:
            errors.append(f"{where}: source_kind must be one of {', '.join(sorted(SOURCE_KINDS))}")
        elif not source_id:
            errors.append(f"{where}: source_id is required")
        else:
            cited = sources.get(f"{kind}:{source_id}")
            if cited is None:
                errors.append(f"{where}: “{kind}:{source_id}” is not in source_cache.json; run python3 scripts/fetch_sources.py")
            elif cited["status"] != "ok":
                errors.append(f"{where}: “{kind}:{source_id}” could not be resolved ({cited['status']})")
                cited = None
        diagram = row.get("diagram")
        if diagram and diagram not in DIAGRAMS:
            errors.append(f"{where}: unknown diagram “{diagram}”; known: {', '.join(sorted(DIAGRAMS))}")
        names = [n.strip() for n in (row.get("people") or "").split(";") if n.strip()]
        for n in names:
            if n not in people:
                errors.append(f"{where}: person “{n}” has no row in {PEOPLE_FILE}")
        note = row.get("originator_note")
        if note and concept["originatorRecordIds"]:
            errors.append(f"{where}: originator_note given, but “{concept['name']}” already has an originator note in the source data")
        content[concept["id"]] = {
            "conceptId": concept["id"],
            "summary": summary,
            "wikipedia": None,
            "source": None if cited is None else {
                "kind": kind, "id": source_id, "title": cited["title"], "authors": cited["authors"],
                "year": cited.get("year"), "venue": cited.get("venue"), "publisher": cited.get("publisher"),
                "workType": cited.get("workType"), "revised": cited.get("revised"), "url": cited["url"],
                "fetched": cited["fetched"],
            },
            "linkCorrection": None,
            "diagram": diagram,
            "people": names,
            "originatorNote": note,
            "provenance": sprov(SOURCE_FILE, row_no),
        }

    if errors:
        print(f"build_content: {len(errors)} problem(s)", file=sys.stderr)
        for e in errors:
            print("  -", e, file=sys.stderr)
        return 1

    domain_name = {d["id"]: d["name"] for d in domains}
    coverage = []
    for d in domains:
        ids = [c["id"] for c in concepts if d["id"] in c["domainIds"]]
        coverage.append({"domain": d["name"], "order": d["order"], "concepts": len(ids), "withContent": sum(1 for i in ids if i in content)})
    write_json(PROCESSED_DIR / "content.json", {
        "license": "Wikipedia excerpts: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Summaries: editorial, unverified. Other sources: cited, not quoted.",
        "concepts": dict(sorted(content.items())),
        "people": dict(sorted(people.items())),
    })
    write_json(REPORTS_DIR / "content_report.json", {
        "conceptsWithContent": len(content),
        "totalConcepts": len(concepts),
        "linkCorrections": sorted(
            ({"concept": by_name_id, **c["linkCorrection"]} for by_name_id, c in ((next(x["name"] for x in concepts if x["id"] == k), v) for k, v in content.items()) if c["linkCorrection"]),
            key=lambda r: r["concept"],
        ),
        "conceptsFromOtherSources": sum(1 for c in content.values() if c["source"]),
        "peopleWithLinks": len(people),
        "coverage": coverage,
    })
    print(f"build_content: {len(content)} concepts with content "
          f"({sum(1 for c in content.values() if c['source'])} from other sources), {len(people)} people, "
          f"{sum(1 for c in content.values() if c['linkCorrection'])} link corrections")
    _ = domain_name
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

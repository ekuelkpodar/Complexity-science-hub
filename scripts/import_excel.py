#!/usr/bin/env python3
"""Convert `Complex Systems.xlsx` and the supplement CSVs into normalized JSON datasets.

The workbook is opened read-only and is never modified. Every output record
keeps the worksheet name and Excel row number it came from.

`data/supplement/*.csv` holds additional, editorially compiled records that are
not in the workbook. They are merged after the workbook rows, never replace a
workbook value, and every record they produce is marked `source: "supplement"`
with the CSV file and row as provenance.

Usage: python3 scripts/import_excel.py
"""
from __future__ import annotations

import re
import sys
from collections import OrderedDict
from urllib.parse import quote

import openpyxl
import pandas as pd
from openpyxl.utils import range_boundaries
from openpyxl.worksheet.formula import ArrayFormula

from common import (
    EXPECTED_SHEETS,
    PROCESSED_DIR,
    REPORTS_DIR,
    SHEET_CONCEPTS,
    SHEET_MAP,
    SHEET_ORIGINATORS,
    SHEET_PEOPLE,
    SUPPLEMENT_DIR,
    SUPPLEMENT_NAME,
    WORKBOOK_NAME,
    WORKBOOK_PATH,
    clean,
    prov,
    read_json,
    read_supplement,
    sha256_of,
    slugify,
    sprov,
    write_json,
)

HEADING_RE = re.compile(r"^(\d+)\.\s+(.+)$")
WIKI_SEARCH_PREFIX = "https://en.wikipedia.org/w/index.php?search="
GROUP_LABEL_RE = re.compile(r"\s&\s|\sand\s|,")


def array_formula_rows(ws, column: int) -> set[int]:
    """Rows of `column` whose value is produced by an array formula."""
    rows: set[int] = set()
    for row in ws.iter_rows(min_col=column, max_col=column):
        cell = row[0]
        if isinstance(cell.value, ArrayFormula):
            min_col, min_row, max_col, max_row = range_boundaries(cell.value.ref)
            if min_col <= column <= max_col:
                rows.update(range(min_row, max_row + 1))
    return rows


def era_sort_key(label: str | None) -> int | None:
    """First four-digit year in an era label. Used only to order eras on a
    timeline; it is not a date for any person, discovery or publication."""
    match = re.search(r"(\d{4})", label or "")
    return int(match.group(1)) if match else None


def main() -> int:
    if not WORKBOOK_PATH.exists():
        print(f"Workbook not found: {WORKBOOK_PATH}", file=sys.stderr)
        return 1

    wb_values = openpyxl.load_workbook(WORKBOOK_PATH, data_only=True)
    wb_formulas = openpyxl.load_workbook(WORKBOOK_PATH)
    missing = [s for s in EXPECTED_SHEETS if s not in wb_values.sheetnames]
    if missing:
        print(f"Missing worksheets: {missing}", file=sys.stderr)
        return 1

    issues: dict[str, list] = {
        "missing_fields": [],
        "stale_formula_values": [],
        "skipped_rows": [],
        "supplement_skipped": [],
    }

    # ------------------------------------------------------------------ People
    ws = wb_values[SHEET_PEOPLE]
    wsf = wb_formulas[SHEET_PEOPLE]
    researchers: "OrderedDict[str, dict]" = OrderedDict()

    def search_url(name: str, cell) -> str:
        # The first cell of the array formula carries no cached hyperlink, so the
        # workbook's own formula (search URL + ENCODEURL(name)) is re-applied.
        return cell.hyperlink.target if cell.hyperlink and cell.hyperlink.target else WIKI_SEARCH_PREFIX + quote(name, safe="")

    for r in range(2, ws.max_row + 1):
        name = clean(ws.cell(r, 1).value)
        if not name:
            continue
        rid = f"person-{slugify(name)}"
        if rid in researchers:
            issues["skipped_rows"].append({**prov(SHEET_PEOPLE, r), "reason": f"duplicate person id {rid}; row merged"})
            researchers[rid]["provenance"].append(prov(SHEET_PEOPLE, r))
            continue
        group, field, contribution = (clean(ws.cell(r, c).value) for c in (2, 3, 4))
        for label, value in (("Group", group), ("Field", field), ("Key contribution", contribution)):
            if value is None:
                issues["missing_fields"].append({**prov(SHEET_PEOPLE, r), "field": label, "record": name})
        researchers[rid] = {
            "id": rid,
            "slug": slugify(name),
            "name": name,
            "kind": "profile",
            "source": "workbook",
            "profileSource": "workbook",
            "isGroupLabel": False,
            "group": group,
            "field": field,
            "contribution": contribution,
            "references": [
                {"url": search_url(name, wsf.cell(r, 5)), "kind": "wikipedia-search", "generatedByFormula": True, "status": "unchecked"}
            ],
            "conceptIds": [],
            "conceptLinks": [],
            "historicalContributionIds": [],
            "originatorRecordIds": [],
            "possibleSameAs": [],
            "provenance": [prov(SHEET_PEOPLE, r)],
        }

    people_count = len(researchers)

    # ------------------------------------------------------------------ Sheet1
    ws = wb_values[SHEET_CONCEPTS]
    wsf = wb_formulas[SHEET_CONCEPTS]
    generated_url_rows = array_formula_rows(wsf, 2)
    domains: list[dict] = []
    concepts: "OrderedDict[str, dict]" = OrderedDict()
    concept_by_name: dict[str, dict] = {}
    current_domain: dict | None = None
    concept_entry_count = 0

    for r in range(1, ws.max_row + 1):
        name = clean(ws.cell(r, 1).value)
        if not name:
            continue
        heading = HEADING_RE.match(name)
        if heading:
            title = heading.group(2).strip()
            current_domain = {
                "id": f"domain-{slugify(title)}",
                "slug": slugify(title),
                "order": int(heading.group(1)),
                "name": title,
                "source": "workbook",
                "sourceLabel": name,
                "conceptIds": [],
                "entryCount": 0,
                "provenance": [prov(SHEET_CONCEPTS, r)],
            }
            domains.append(current_domain)
            continue
        if current_domain is None:
            issues["skipped_rows"].append({**prov(SHEET_CONCEPTS, r), "reason": "concept row before any domain heading", "value": name})
            continue
        concept_entry_count += 1
        url = clean(ws.cell(r, 2).value)
        map_linked = clean(ws.cell(r, 3).value)
        notes = clean(ws.cell(r, 4).value)
        if url is None:
            issues["missing_fields"].append({**prov(SHEET_CONCEPTS, r), "field": "Wikipedia URL", "record": name})
        concept = concept_by_name.get(name)
        if concept is None:
            cid = f"concept-{slugify(name)}"
            if cid in concepts:
                raise SystemExit(f"Slug collision between distinct concept names: {name!r} vs {concepts[cid]['name']!r}")
            concept = {
                "id": cid,
                "slug": slugify(name),
                "name": name,
                "source": "workbook",
                "sourceOrder": len(concepts),
                "domainIds": [],
                "researcherIds": [],
                "researcherLinks": [],
                "historicalContributionIds": [],
                "originatorRecordIds": [],
                "references": [],
                "sourceEntries": [],
            }
            concepts[cid] = concept
            concept_by_name[name] = concept
        if current_domain["id"] not in concept["domainIds"]:
            concept["domainIds"].append(current_domain["id"])
        if concept["id"] not in current_domain["conceptIds"]:
            current_domain["conceptIds"].append(concept["id"])
        current_domain["entryCount"] += 1
        if url and all(ref["url"] != url for ref in concept["references"]):
            concept["references"].append(
                {"url": url, "kind": "wikipedia-article", "generatedByFormula": r in generated_url_rows, "status": "unchecked"}
            )
        concept["sourceEntries"].append(
            {
                **prov(SHEET_CONCEPTS, r),
                "domainId": current_domain["id"],
                "wikipediaUrl": url,
                "wikipediaUrlGeneratedByFormula": r in generated_url_rows,
                "mapLinkedResearchers": map_linked,
                "originatorNotes": notes,
            }
        )

    workbook_counts = {"conceptEntries": concept_entry_count, "distinctConcepts": len(concepts), "domains": len(domains)}

    # ------------------------------------------- Supplement: domains, concepts
    def skip(filename: str, row: int, reason: str, record: str | None) -> None:
        issues["supplement_skipped"].append({**sprov(filename, row), "reason": reason, "record": record})

    domain_by_name = {d["name"]: d for d in domains}
    for row, rec in read_supplement("domains.csv"):
        title = rec.get("domain")
        if not title:
            continue
        if title in domain_by_name or any(d["slug"] == slugify(title) for d in domains):
            skip("domains.csv", row, "domain already exists", title)
            continue
        order = len(domains) + 1
        domain = {
            "id": f"domain-{slugify(title)}",
            "slug": slugify(title),
            "order": order,
            "name": title,
            "source": "supplement",
            "sourceLabel": f"{order}. {title}",
            "conceptIds": [],
            "entryCount": 0,
            "provenance": [sprov("domains.csv", row)],
        }
        domains.append(domain)
        domain_by_name[title] = domain

    supplement_originator_rows: list[tuple[int, str, str]] = []
    for row, rec in read_supplement("concepts.csv"):
        name, domain_name, url, text = rec.get("concept"), rec.get("domain"), rec.get("wikipedia_url"), rec.get("originators")
        if not name:
            continue
        domain = domain_by_name.get(domain_name or "")
        if domain is None:
            skip("concepts.csv", row, f"unknown domain {domain_name!r}", name)
            continue
        cid = f"concept-{slugify(name)}"
        if name in concept_by_name or cid in concepts:
            skip("concepts.csv", row, "a concept with this name or slug already exists; the existing record is kept", name)
            continue
        concept_entry_count += 1
        concept = {
            "id": cid,
            "slug": slugify(name),
            "name": name,
            "source": "supplement",
            "sourceOrder": len(concepts),
            "domainIds": [domain["id"]],
            "researcherIds": [],
            "researcherLinks": [],
            "historicalContributionIds": [],
            "originatorRecordIds": [],
            "references": [{"url": url, "kind": "wikipedia-article", "generatedByFormula": False, "status": "unchecked", "source": "supplement"}] if url else [],
            "sourceEntries": [
                {
                    **sprov("concepts.csv", row),
                    "domainId": domain["id"],
                    "wikipediaUrl": url,
                    "wikipediaUrlGeneratedByFormula": False,
                    "mapLinkedResearchers": None,
                    "originatorNotes": text,
                }
            ],
        }
        concepts[cid] = concept
        concept_by_name[name] = concept
        domain["conceptIds"].append(cid)
        domain["entryCount"] += 1
        if text:
            supplement_originator_rows.append((row, name, text))

    # --------------------------------------------------------- Map Originators
    ws = wb_values[SHEET_MAP]
    wsf = wb_formulas[SHEET_MAP]
    tracks: "OrderedDict[str, dict]" = OrderedDict()
    history: list[dict] = []
    unmatched_history: list[dict] = []

    def add_history(hid: str, p: dict, source: str, track_label, map_concept, matched, originator, contribution, era, url_for) -> None:
        direct = source == "workbook"
        method = "map-match-column" if direct else "supplement-history-row"
        status = "direct" if direct else "supplement"
        track_id = None
        if track_label:
            track_id = f"track-{slugify(track_label)}"
            if track_id not in tracks:
                m = re.match(r"^(\d+)\s+(.+)$", track_label)
                tracks[track_id] = {
                    "id": track_id,
                    "slug": slugify(track_label),
                    "order": int(m.group(1)) if m else len(tracks) + 1,
                    "name": m.group(2) if m else track_label,
                    "source": source,
                    "sourceLabel": track_label,
                    "contributionIds": [],
                    "provenance": [],
                }

        concept = concept_by_name.get(matched) if matched else None
        if matched and concept is None:
            unmatched_history.append({**p, "matchingConcept": matched, "reason": "matching concept not found"})

        researcher_id = None
        reference = None
        if originator:
            researcher_id = f"person-{slugify(originator)}"
            reference = {"url": url_for(originator), "kind": "wikipedia-search", "generatedByFormula": direct, "status": "unchecked", "source": source}
            person = researchers.get(researcher_id)
            if person is None:
                person = {
                    "id": researcher_id,
                    "slug": slugify(originator),
                    "name": originator,
                    "kind": "map-figure",
                    "source": source,
                    "profileSource": None,
                    "isGroupLabel": bool(GROUP_LABEL_RE.search(originator)),
                    "group": None,
                    "field": None,
                    "contribution": None,
                    "references": [reference],
                    "conceptIds": [],
                    "conceptLinks": [],
                    "historicalContributionIds": [],
                    "originatorRecordIds": [],
                    "possibleSameAs": [],
                    "provenance": [],
                }
                researchers[researcher_id] = person
            elif person["name"] != originator:
                raise SystemExit(f"Person slug collision: {originator!r} vs {person['name']!r}")
            if p not in person["provenance"]:
                person["provenance"].append(p)
            person["historicalContributionIds"].append(hid)
            if concept is not None:
                link = next((l for l in person["conceptLinks"] if l["conceptId"] == concept["id"] and l["method"] == method), None)
                if link is None:
                    link = {"conceptId": concept["id"], "method": method, "status": status, "provenance": []}
                    person["conceptLinks"].append(link)
                link["provenance"].append(p)

        if concept is not None:
            concept["historicalContributionIds"].append(hid)
        if track_id:
            tracks[track_id]["contributionIds"].append(hid)
            tracks[track_id]["provenance"].append(p)

        history.append(
            {
                "id": hid,
                "source": source,
                "trackId": track_id,
                "trackLabel": track_label,
                "mapConcept": map_concept,
                "matchingConceptName": matched,
                "conceptId": concept["id"] if concept else None,
                "originatorName": originator,
                "researcherId": researcher_id,
                "contribution": contribution,
                "era": era,
                "eraSortKey": era_sort_key(era),
                "eraIsApproximate": True,
                "reference": reference,
                "provenance": [p],
            }
        )

    for r in range(2, ws.max_row + 1):
        track_label, map_concept, matched, originator, contribution, era = (clean(ws.cell(r, c).value) for c in range(1, 7))
        if not any((track_label, map_concept, matched, originator, contribution, era)):
            continue
        for label, value in (("Track on map", track_label), ("Concept (as on map)", map_concept),
                             ("Originator / key figure", originator), ("Contribution (as labeled on map)", contribution),
                             ("Era on map", era)):
            if value is None:
                issues["missing_fields"].append({**prov(SHEET_MAP, r), "field": label, "record": map_concept or contribution})
        add_history(f"hist-r{r}", prov(SHEET_MAP, r), "workbook", track_label, map_concept, matched, originator, contribution, era,
                    lambda name, cell=wsf.cell(r, 7): search_url(name, cell))

    workbook_counts.update({
        "historicalContributions": len(history),
        "tracks": len(tracks),
        "researcherProfiles": people_count,
        "mapOnlyFigures": len(researchers) - people_count,
        "peopleRecordsTotal": len(researchers),
    })
    workbook_history = list(history)
    unmatched_workbook_history = list(unmatched_history)

    # --------------------------------------------- Supplement: people, history
    supplement_profiles_for_map_figures: list[dict] = []
    for row, rec in read_supplement("people.csv"):
        name = rec.get("name")
        if not name:
            continue
        rid = f"person-{slugify(name)}"
        p = sprov("people.csv", row)
        person = researchers.get(rid)
        if person is not None and person["name"] != name:
            skip("people.csv", row, f"slug collides with a differently spelled name ({person['name']!r}); not merged", name)
            continue
        if person is not None and person["profileSource"] is not None:
            skip("people.csv", row, "this person already has a profile; the existing profile is kept", name)
            continue
        fields = {"group": rec.get("group"), "field": rec.get("field"), "contribution": rec.get("key_contribution")}
        if person is not None:
            # Identical name to a person the workbook only names on the map: the
            # workbook record is kept and gains a supplement-sourced profile.
            person.update({"kind": "profile", "profileSource": "supplement", **fields})
            person["provenance"].append(p)
            supplement_profiles_for_map_figures.append({"name": name, "id": rid, "method": "exact-name", "provenance": person["provenance"]})
            continue
        researchers[rid] = {
            "id": rid,
            "slug": slugify(name),
            "name": name,
            "kind": "profile",
            "source": "supplement",
            "profileSource": "supplement",
            "isGroupLabel": False,
            **fields,
            "references": [
                {"url": WIKI_SEARCH_PREFIX + quote(name, safe=""), "kind": "wikipedia-search", "generatedByFormula": False, "status": "unchecked", "source": "supplement"}
            ],
            "conceptIds": [],
            "conceptLinks": [],
            "historicalContributionIds": [],
            "originatorRecordIds": [],
            "possibleSameAs": [],
            "provenance": [p],
        }

    for row, rec in read_supplement("history.csv"):
        if not any(rec.values()):
            continue
        add_history(f"hist-s{row}", sprov("history.csv", row), "supplement", rec.get("track"), rec.get("topic"), rec.get("matching_concept"),
                    rec.get("originator"), rec.get("contribution"), rec.get("era"), lambda name: WIKI_SEARCH_PREFIX + quote(name, safe=""))

    # ----------------------------------------------------- Concept Originators
    ws = wb_values[SHEET_ORIGINATORS]
    originators: list[dict] = []
    unmatched_originators: list[dict] = []
    matchable = [p for p in researchers.values() if not p["isGroupLabel"]]
    name_patterns = [(p, re.compile(r"(?<!\w)" + re.escape(p["name"]) + r"(?!\w)")) for p in matchable]

    def add_originator(oid: str, p: dict, source: str, concept_name, text) -> None:
        concept = concept_by_name.get(concept_name) if concept_name else None
        if concept is None:
            unmatched_originators.append({**p, "concept": concept_name, "reason": "concept not found"})
        else:
            concept["originatorRecordIds"].append(oid)
        mentioned: list[str] = []
        for person, pattern in name_patterns:
            if text and pattern.search(text):
                mentioned.append(person["id"])
                person["originatorRecordIds"].append(oid)
                if concept is not None:
                    link = next((l for l in person["conceptLinks"] if l["conceptId"] == concept["id"] and l["method"] == "originator-note-exact-name"), None)
                    if link is None:
                        link = {"conceptId": concept["id"], "method": "originator-note-exact-name", "status": "inferred", "provenance": []}
                        person["conceptLinks"].append(link)
                    link["provenance"].append(p)
        originators.append(
            {
                "id": oid,
                "source": source,
                "conceptName": concept_name,
                "conceptId": concept["id"] if concept else None,
                "text": text,
                "attributions": [seg.strip() for seg in (text or "").split(";") if seg.strip()],
                "mentionedResearcherIds": mentioned,
                "provenance": [p],
            }
        )

    for r in range(2, ws.max_row + 1):
        concept_name = clean(ws.cell(r, 1).value)
        text = clean(ws.cell(r, 2).value)
        if not concept_name and not text:
            continue
        if not concept_name or not text:
            issues["missing_fields"].append({**prov(SHEET_ORIGINATORS, r), "field": "Concept" if not concept_name else "Originators", "record": concept_name or text})
        add_originator(f"orig-r{r}", prov(SHEET_ORIGINATORS, r), "workbook", concept_name, text)
    workbook_counts["originatorRecords"] = len(originators)
    workbook_originators = list(originators)

    for row, concept_name, text in supplement_originator_rows:
        add_originator(f"orig-s{row}", sprov("concepts.csv", row), "supplement", concept_name, text)

    # ------------------------------------------------- Cross-links and checks
    for person in researchers.values():
        seen: list[str] = []
        for link in person["conceptLinks"]:
            if link["conceptId"] not in seen:
                seen.append(link["conceptId"])
        person["conceptIds"] = seen
        person["namedOnMap"] = bool(person["historicalContributionIds"])
        for cid in seen:
            concept = concepts[cid]
            concept["researcherIds"].append(person["id"])
            for link in person["conceptLinks"]:
                if link["conceptId"] == cid:
                    concept["researcherLinks"].append({"researcherId": person["id"], **{k: link[k] for k in ("method", "status", "provenance")}})

    # Near-identical names are reported, never merged.
    ambiguous: list[dict] = []
    tokens = {p["id"]: [t for t in slugify(p["name"]).split("-") if t] for p in matchable}
    for i, first in enumerate(matchable):
        for second in matchable[i + 1:]:
            ta, tb = tokens[first["id"]], tokens[second["id"]]
            if not ta or not tb or ta[-1] != tb[-1]:
                continue
            if set(ta) <= set(tb) or set(tb) <= set(ta):
                first["possibleSameAs"].append(second["id"])
                second["possibleSameAs"].append(first["id"])
                ambiguous.append({
                    "names": [first["name"], second["name"]],
                    "ids": [first["id"], second["id"]],
                    "reason": "one name's tokens are a subset of the other's (same surname); kept as separate records",
                    "provenance": [first["provenance"][0], second["provenance"][0]],
                })

    exact_merges = [
        {"name": p["name"], "id": p["id"], "method": "exact-name", "provenance": p["provenance"]}
        for p in researchers.values()
        if p["profileSource"] == "workbook" and p["namedOnMap"]
    ]

    # Sheet1 column C is a formula over Map Originators; compare its cached value.
    expected_c: dict[str, list[str]] = {}
    for h in workbook_history:
        if h["matchingConceptName"] and h["originatorName"]:
            names = expected_c.setdefault(h["matchingConceptName"], [])
            if h["originatorName"] not in names:
                names.append(h["originatorName"])
    originator_text = {o["conceptName"]: o["text"] for o in workbook_originators}
    for concept in concepts.values():
        if concept["source"] != "workbook":
            continue
        for entry in concept["sourceEntries"]:
            expected = "; ".join(expected_c.get(concept["name"], [])) or None
            if entry["mapLinkedResearchers"] != expected:
                issues["stale_formula_values"].append({**{k: entry[k] for k in ("workbook", "worksheet", "row")}, "column": "C", "cached": entry["mapLinkedResearchers"], "recomputed": expected})
            if entry["originatorNotes"] != originator_text.get(concept["name"]):
                issues["stale_formula_values"].append({**{k: entry[k] for k in ("workbook", "worksheet", "row")}, "column": "D", "cached": entry["originatorNotes"], "recomputed": originator_text.get(concept["name"])})

    # Optional: merge results of scripts/check_urls.py (network) when present.
    url_check_path = REPORTS_DIR / "url_check.json"
    url_status = read_json(url_check_path).get("results", {}) if url_check_path.exists() else {}
    for concept in concepts.values():
        for ref in concept["references"]:
            if ref["url"] in url_status:
                ref["status"] = url_status[ref["url"]]["status"]
                if url_status[ref["url"]].get("resolvedTitle"):
                    ref["resolvedTitle"] = url_status[ref["url"]]["resolvedTitle"]

    # pandas is used for the tabular summaries in the report.
    concept_df = pd.DataFrame(
        [{"name": c["name"], "entries": len(c["sourceEntries"]), "domains": len(c["domainIds"])} for c in concepts.values()]
    )
    duplicates = [
        {
            "name": c["name"],
            "conceptId": c["id"],
            "entries": [{"row": e["row"], "worksheet": e["worksheet"], "domainId": e["domainId"]} for e in c["sourceEntries"]],
        }
        for c in concepts.values()
        if len(c["sourceEntries"]) > 1
    ]
    history_df = pd.DataFrame(history)

    counts = {
        "conceptEntries": concept_entry_count,
        "distinctConcepts": len(concepts),
        "domains": len(domains),
        "historicalContributions": len(history),
        "researcherProfiles": sum(1 for p in researchers.values() if p["kind"] == "profile"),
        "mapOnlyFigures": sum(1 for p in researchers.values() if p["kind"] == "map-figure"),
        "peopleRecordsTotal": len(researchers),
        "originatorRecords": len(originators),
        "tracks": len(tracks),
        "eras": int(history_df["era"].nunique()),
        "conceptsWithMultipleEntries": int((concept_df["entries"] > 1).sum()),
        "conceptsWithHistoricalContributions": sum(1 for c in concepts.values() if c["historicalContributionIds"]),
        "conceptsWithOriginatorRecords": sum(1 for c in concepts.values() if c["originatorRecordIds"]),
        "historyRowsWithoutMatchingConcept": sum(1 for h in history if h["conceptId"] is None),
        "formulaGeneratedConceptUrls": sum(1 for c in concepts.values() for ref in c["references"] if ref["generatedByFormula"]),
    }
    supplement_counts = {
        "concepts": sum(1 for c in concepts.values() if c["source"] == "supplement"),
        "domains": sum(1 for d in domains if d["source"] == "supplement"),
        "researcherProfiles": sum(1 for p in researchers.values() if p["profileSource"] == "supplement"),
        "newPeople": sum(1 for p in researchers.values() if p["source"] == "supplement"),
        "profilesForWorkbookMapFigures": len(supplement_profiles_for_map_figures),
        "historicalContributions": sum(1 for h in history if h["source"] == "supplement"),
        "originatorRecords": sum(1 for o in originators if o["source"] == "supplement"),
        "tracks": sum(1 for t in tracks.values() if t["source"] == "supplement"),
        "skippedRows": len(issues["supplement_skipped"]),
    }
    eras = [
        {"label": label, "sortKey": era_sort_key(label), "count": int(n)}
        for label, n in history_df["era"].value_counts().items()
    ]
    eras.sort(key=lambda e: (e["sortKey"] or 0, e["label"]))

    metadata = {
        "workbook": WORKBOOK_NAME,
        "workbookSha256": sha256_of(WORKBOOK_PATH),
        "worksheets": EXPECTED_SHEETS,
        "counts": counts,
        "workbookCounts": workbook_counts,
        "supplement": {
            "directory": SUPPLEMENT_NAME,
            "files": {path.name: sha256_of(path) for path in sorted(SUPPLEMENT_DIR.glob("*.csv"))},
            "counts": supplement_counts,
        },
        "eras": eras,
        "researchGroups": sorted({p["group"] for p in researchers.values() if p["group"]}),
        "researchFields": sorted({p["field"] for p in researchers.values() if p["field"]}),
        "urlCheckApplied": bool(url_status),
        "notes": [
            "Era labels belong to concept placements on the source map. They are approximate periods, not birth, discovery or publication dates.",
            "Wikipedia links for people are search links produced by a workbook formula, not verified article links.",
            "Some concept Wikipedia URLs are produced by a workbook formula from the concept name and may not correspond to an existing article.",
            "Records marked source=supplement come from data/supplement/*.csv, an editorial compilation added to the workbook data. Their era labels are approximate decades of the cited work.",
        ],
    }

    write_json(PROCESSED_DIR / "concepts.json", list(concepts.values()))
    write_json(PROCESSED_DIR / "domains.json", domains)
    write_json(PROCESSED_DIR / "researchers.json", list(researchers.values()))
    write_json(PROCESSED_DIR / "history.json", history)
    write_json(PROCESSED_DIR / "originators.json", originators)
    write_json(PROCESSED_DIR / "tracks.json", list(tracks.values()))
    write_json(PROCESSED_DIR / "metadata.json", metadata)
    write_json(
        REPORTS_DIR / "import_report.json",
        {
            "counts": counts,
            "workbookCounts": workbook_counts,
            "supplementCounts": supplement_counts,
            "supplementSkippedRows": issues["supplement_skipped"],
            "supplementProfilesForWorkbookMapFigures": supplement_profiles_for_map_figures,
            "duplicateConceptNames": duplicates,
            "missingFields": issues["missing_fields"],
            "unmatchedOriginatorRecords": unmatched_originators,
            "unmatchedHistoricalRecords": unmatched_workbook_history,
            "unmatchedSupplementHistoricalRecords": [u for u in unmatched_history if u not in unmatched_workbook_history],
            "historyRowsWithoutMatchingConcept": [
                {**h["provenance"][0], "mapConcept": h["mapConcept"], "originator": h["originatorName"]}
                for h in workbook_history if h["conceptId"] is None
            ],
            "ambiguousResearcherMatches": ambiguous,
            "exactNameMergesAcrossSheets": exact_merges,
            "staleFormulaValues": issues["stale_formula_values"],
            "skippedRows": issues["skipped_rows"],
        },
    )

    print("Imported from", WORKBOOK_NAME, "+", SUPPLEMENT_NAME)
    print("  supplement:", supplement_counts)
    for key, value in counts.items():
        print(f"  {key:42s} {value}")
    print(f"  ambiguous researcher name pairs            {len(ambiguous)}")
    print(f"  unmatched originator records               {len(unmatched_originators)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

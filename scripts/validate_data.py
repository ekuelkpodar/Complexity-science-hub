#!/usr/bin/env python3
"""Validate the processed datasets against the workbook and the supplement, and write reports.

Outputs data/reports/validation_report.json and validation_report.md.
Exit code is non-zero when a hard check fails.

Usage: python3 scripts/validate_data.py   (run after import_excel.py and build_graph.py)
"""
from __future__ import annotations

import pandas as pd

from common import (
    PROCESSED_DIR, REPORTS_DIR, SUPPLEMENT_DIR, SHEET_CONCEPTS, SHEET_MAP, SHEET_ORIGINATORS, SHEET_PEOPLE,
    WORKBOOK_PATH, is_safe_http_url, read_json, sha256_of, write_json,
)


def main() -> int:
    concepts = read_json(PROCESSED_DIR / "concepts.json")
    domains = read_json(PROCESSED_DIR / "domains.json")
    researchers = read_json(PROCESSED_DIR / "researchers.json")
    history = read_json(PROCESSED_DIR / "history.json")
    originators = read_json(PROCESSED_DIR / "originators.json")
    tracks = read_json(PROCESSED_DIR / "tracks.json")
    metadata = read_json(PROCESSED_DIR / "metadata.json")
    graph = read_json(PROCESSED_DIR / "graph.json")
    imported = read_json(REPORTS_DIR / "import_report.json")
    url_check_path = REPORTS_DIR / "url_check.json"
    url_check = read_json(url_check_path) if url_check_path.exists() else None

    checks: list[dict] = []

    def check(name: str, ok: bool, detail: str = "") -> None:
        checks.append({"check": name, "passed": bool(ok), "detail": detail})

    # Independent recount with pandas (a second reading of the workbook).
    sheets = pd.read_excel(WORKBOOK_PATH, sheet_name=None, header=None, dtype=str)
    col_a = sheets[SHEET_CONCEPTS][0].dropna().str.strip()
    col_a = col_a[col_a != ""]
    is_heading = col_a.str.match(r"^\d+\.\s+")
    raw = {
        "conceptEntries": int((~is_heading).sum()),
        "distinctConcepts": int(col_a[~is_heading].nunique()),
        "domains": int(is_heading.sum()),
        "historicalContributions": int(sheets[SHEET_MAP].iloc[1:, :6].dropna(how="all").shape[0]),
        "originatorRecords": int(sheets[SHEET_ORIGINATORS].iloc[1:, 0].dropna().shape[0]),
        "researcherProfiles": int(sheets[SHEET_PEOPLE].iloc[1:, 0].dropna().shape[0]),
        "tracks": int(sheets[SHEET_MAP].iloc[1:, 0].dropna().nunique()),
    }
    for key, value in raw.items():
        check(f"count:{key}", metadata["workbookCounts"][key] == value, f"workbook={value} processed={metadata['workbookCounts'][key]}")

    # Supplement: every CSV row is either imported or listed as skipped, and
    # no workbook-sourced record was displaced by it.
    supp = metadata["supplement"]["counts"]
    skipped = imported["supplementSkippedRows"]

    def csv_rows(name: str) -> int:
        path = SUPPLEMENT_DIR / name
        return int(pd.read_csv(path, dtype=str).dropna(how="all").shape[0]) if path.exists() else 0

    def skipped_in(name: str) -> int:
        return sum(1 for s in skipped if s["worksheet"] == name)

    check("supplement:domains", supp["domains"] == csv_rows("domains.csv") - skipped_in("domains.csv"))
    check("supplement:concepts", supp["concepts"] == csv_rows("concepts.csv") - skipped_in("concepts.csv"))
    check("supplement:profiles", supp["researcherProfiles"] == csv_rows("people.csv") - skipped_in("people.csv"))
    check("supplement:history", supp["historicalContributions"] == csv_rows("history.csv") - skipped_in("history.csv"))
    check("supplement history rows match an existing concept or leave the cell empty", not imported["unmatchedSupplementHistoricalRecords"],
          str(imported["unmatchedSupplementHistoricalRecords"][:3]))
    check("supplement history originators all have a profile",
          not [r["name"] for r in researchers if r["source"] == "supplement" and r["kind"] == "map-figure"])
    check("supplement files unchanged since import",
          metadata["supplement"]["files"] == {p.name: sha256_of(p) for p in sorted(SUPPLEMENT_DIR.glob("*.csv"))})
    for key in ("distinctConcepts", "domains", "historicalContributions", "originatorRecords"):
        label = {"distinctConcepts": concepts, "domains": domains, "historicalContributions": history, "originatorRecords": originators}[key]
        check(f"workbook records intact:{key}", sum(1 for r in label if r["source"] == "workbook") == raw[key])
    check("workbook profiles intact", sum(1 for r in researchers if r["profileSource"] == "workbook") == raw["researcherProfiles"])

    check("workbook unchanged since import", metadata["workbookSha256"] == sha256_of(WORKBOOK_PATH))
    check("every concept entry preserved", sum(len(c["sourceEntries"]) for c in concepts if c["source"] == "workbook") == raw["conceptEntries"])
    check("domain order is 1..N", [d["order"] for d in domains] == list(range(1, len(domains) + 1)))

    for label, records in (("concept", concepts), ("domain", domains), ("researcher", researchers)):
        slugs = [r["slug"] for r in records]
        check(f"unique {label} slugs", len(slugs) == len(set(slugs)))
    for label, records in (("concept", concepts), ("domain", domains), ("researcher", researchers),
                           ("history", history), ("originator", originators), ("track", tracks)):
        ids = [r["id"] for r in records]
        check(f"unique {label} ids", len(ids) == len(set(ids)))
        check(f"{label} records carry provenance",
              all((r.get("provenance") or r.get("sourceEntries")) for r in records))

    concept_ids = {c["id"] for c in concepts}
    domain_ids = {d["id"] for d in domains}
    person_ids = {r["id"] for r in researchers}
    history_ids = {h["id"] for h in history}
    originator_ids = {o["id"] for o in originators}
    dangling = []
    for c in concepts:
        dangling += [(c["id"], x) for x in c["domainIds"] if x not in domain_ids]
        dangling += [(c["id"], x) for x in c["researcherIds"] if x not in person_ids]
        dangling += [(c["id"], x) for x in c["historicalContributionIds"] if x not in history_ids]
        dangling += [(c["id"], x) for x in c["originatorRecordIds"] if x not in originator_ids]
    for r in researchers:
        dangling += [(r["id"], x) for x in r["conceptIds"] if x not in concept_ids]
        dangling += [(r["id"], x) for x in r["historicalContributionIds"] if x not in history_ids]
    for h in history:
        if h["conceptId"] and h["conceptId"] not in concept_ids:
            dangling.append((h["id"], h["conceptId"]))
        if h["researcherId"] and h["researcherId"] not in person_ids:
            dangling.append((h["id"], h["researcherId"]))
    check("no dangling cross-references", not dangling, str(dangling[:5]))

    invalid_urls = []
    for owner in concepts + researchers:
        for ref in owner["references"]:
            if not is_safe_http_url(ref["url"]):
                invalid_urls.append({"owner": owner["id"], "url": ref["url"], "problem": "not an http(s) URL"})
    check("all reference URLs use http(s)", not invalid_urls, str(invalid_urls[:3]))
    check("graph integrity", not graph["integrity"]["violations"], f"{len(graph['integrity']['violations'])} violations")

    unresolved = []
    if url_check:
        owners = {}
        for c in concepts:
            for ref in c["references"]:
                owners.setdefault(ref["url"], []).append(c["name"])
        unresolved = [
            {"url": url, "status": r["status"], "concepts": owners.get(url, [])}
            for url, r in sorted(url_check["results"].items()) if r["status"] in ("missing", "disambiguation")
        ]

    report = {
        "passed": all(c["passed"] for c in checks),
        "importedRecordCounts": metadata["counts"],
        "workbookCounts": metadata["workbookCounts"],
        "supplementCounts": supp,
        "supplementSkippedRows": skipped,
        "workbookRecount": raw,
        "checks": checks,
        "duplicateConceptNames": imported["duplicateConceptNames"],
        "missingFields": imported["missingFields"],
        "unmatchedOriginatorRecords": imported["unmatchedOriginatorRecords"],
        "unmatchedHistoricalRecords": imported["unmatchedHistoricalRecords"],
        "historyRowsWithoutMatchingConcept": imported["historyRowsWithoutMatchingConcept"],
        "ambiguousResearcherMatches": imported["ambiguousResearcherMatches"],
        "exactNameMergesAcrossSheets": imported["exactNameMergesAcrossSheets"],
        "staleFormulaValues": imported["staleFormulaValues"],
        "invalidExternalUrls": {
            "malformed": invalid_urls,
            "networkCheck": url_check["summary"] if url_check else "not run (scripts/check_urls.py)",
            "unresolvedOnWikipedia": unresolved,
        },
        "graph": {"stats": graph["stats"], "integrityViolations": graph["integrity"]["violations"]},
    }
    write_json(REPORTS_DIR / "validation_report.json", report)

    lines = ["# Data validation report", "", f"Overall: **{'PASS' if report['passed'] else 'FAIL'}**", "",
             "## Imported record counts", "", "| Dataset | Workbook recount | Processed |", "|---|---:|---:|"]
    lines += [f"| {k} | {v} | {metadata['workbookCounts'][k]} |" for k, v in raw.items()]
    lines += ["", "## Supplement (data/supplement/*.csv)", "", "| Dataset | Records |", "|---|---:|"]
    lines += [f"| {k} | {v} |" for k, v in supp.items()]
    lines += ["", "## Totals shown on the site", "", "| Dataset | Records |", "|---|---:|"]
    lines += [f"| {k} | {v} |" for k, v in metadata["counts"].items()]
    lines += ["", "## Checks", ""] + [f"- [{'x' if c['passed'] else ' '}] {c['check']} {c['detail']}".rstrip() for c in checks]
    lines += ["", "## Findings", "",
              f"- Concept names with more than one source entry: {len(report['duplicateConceptNames'])} (grouped into one page each; all entries kept)",
              f"- Missing fields: {len(report['missingFields'])}",
              f"- Originator records with no matching concept: {len(report['unmatchedOriginatorRecords'])}",
              f"- Map rows naming a Sheet1 concept that does not exist: {len(report['unmatchedHistoricalRecords'])}",
              f"- Map rows with an empty 'Matching concept in Sheet1' cell (kept, shown unlinked): {len(report['historyRowsWithoutMatchingConcept'])}",
              f"- Near-identical researcher names kept separate: {len(report['ambiguousResearcherMatches'])} "
              + "; ".join(" / ".join(a["names"]) for a in report["ambiguousResearcherMatches"]),
              f"- Names identical in People and Map Originators (treated as one person): {len(report['exactNameMergesAcrossSheets'])} "
              + ", ".join(m["name"] for m in report["exactNameMergesAcrossSheets"]),
              f"- Cached formula values that disagree with a recomputation: {len(report['staleFormulaValues'])}",
              f"- Malformed URLs: {len(invalid_urls)}",
              f"- Wikipedia network check: {report['invalidExternalUrls']['networkCheck']}",
              f"- Graph: {graph['stats']['nodes']} nodes, {graph['stats']['edges']} edges, {len(graph['integrity']['violations'])} integrity violations", ""]
    for m in report["missingFields"]:
        lines.append(f"  - Missing `{m['field']}` at {m['worksheet']} row {m['row']} ({m['record']})")
    (REPORTS_DIR / "validation_report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    failed = [c for c in checks if not c["passed"]]
    print(f"{len(checks) - len(failed)}/{len(checks)} checks passed")
    for c in failed:
        print("FAILED:", c["check"], c["detail"])
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())

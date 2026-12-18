# Data model

All files are in `data/processed/` and validated by `src/lib/data/schemas.ts`.

## Provenance

```ts
interface SourceProvenance { workbook: string; worksheet: string; row: number } // 1-based Excel row
```

Every record has at least one. Source values are trimmed of surrounding whitespace and otherwise unchanged.

## Two sources

Every concept, domain, researcher, history row, originator record and track has `source: "workbook" | "supplement"`.

- **Workbook** records come from `Complex Systems.xlsx` as described below.
- **Supplement** records come from `data/supplement/*.csv` and have provenance `{ workbook: "data/supplement", worksheet: "<file>.csv", row }` (row 1 is the CSV header). IDs: `hist-s<row>` and `orig-s<row>`.

| File | Columns | Produces |
|---|---|---|
| `domains.csv` | `order, domain` | Domains numbered after the workbook's |
| `concepts.csv` | `domain, concept, wikipedia_url, originators` | A concept in an existing domain; an originator record when `originators` is filled |
| `people.csv` | `name, group, field, key_contribution` | A researcher profile |
| `history.csv` | `track, topic, matching_concept, originator, contribution, era` | A historical contribution |

Merge rules: supplement rows are processed after workbook rows. A concept whose name or slug already exists, or a profile for someone who already has one, is skipped and reported (`supplementSkippedRows`). A person the workbook names only on its map gains the supplement profile on an identical name and keeps `source: "workbook"` with `profileSource: "supplement"`. `metadata.json` carries totals in `counts`, workbook-only numbers in `workbookCounts` and supplement numbers plus file hashes in `supplement`.

## Entities

| File | Entity | ID | Source |
|---|---|---|---|
| `domains.json` | Domain | `domain-<slug>` | Sheet1 rows matching `^\d+\. ` |
| `concepts.json` | Concept | `concept-<slug>` | Sheet1 non-heading rows, grouped by exact name |
| `researchers.json` | Researcher | `person-<slug>` | People rows (`kind: "profile"`) and Map Originators names not in People (`kind: "map-figure"`) |
| `history.json` | HistoricalContribution | `hist-r<row>` | Map Originators rows |
| `originators.json` | OriginatorRecord | `orig-r<row>` | Concept Originators rows |
| `tracks.json` | Track | `track-<slug>` | Distinct "Track on map" values |
| `metadata.json` | — | — | Counts, eras, groups, fields, workbook SHA-256 |
| `graph.json` | Graph | see ONTOLOGY.md | Derived from the files above |

### Concept

`name`, `slug`, `sourceOrder`, `domainIds[]`, `researcherIds[]`, `researcherLinks[]` (with `method`, `status`, `provenance`), `historicalContributionIds[]`, `originatorRecordIds[]`, `references[]`, `sourceEntries[]`.

A name that occurs in several Sheet1 rows (14 names, 29 rows) becomes one concept whose `sourceEntries` keeps every row with its domain, URL, cached column C (map-linked researchers) and column D (originator notes).

### Reference

`{ url, kind: "wikipedia-article" | "wikipedia-search", generatedByFormula, status, resolvedTitle? }`

- `generatedByFormula` is true when the cell is filled by a spreadsheet formula (Sheet1 B7:B343 build a URL from the concept name; all People/Map links are search URLs built from the name).
- `status` is `unchecked` unless `scripts/check_urls.py` has run: `ok`, `redirect`, `missing`, `disambiguation`.

### Researcher

`kind`, `isGroupLabel`, `group`, `field`, `contribution` (null for map figures), `conceptLinks[]`, `historicalContributionIds[]`, `originatorRecordIds[]`, `possibleSameAs[]`, `namedOnMap`, `provenance[]`.

### HistoricalContribution

`trackId`, `mapConcept` (label on the map), `matchingConceptName` (verbatim), `conceptId` (null when the cell is empty — 99 rows), `originatorName`, `researcherId`, `contribution`, `era` (verbatim), `eraSortKey` (ordering only), `eraIsApproximate: true`.

## Slugs and IDs

`slugify` (in `scripts/common.py`): NFKD-fold accents, lowercase, `&` → `and`, drop apostrophes, non-alphanumerics → `-`. Deterministic; the import aborts if two different names collide. History and originator IDs use the Excel row, so inserting rows above them changes those IDs (concept, domain and person IDs are unaffected).

## Matching rules

| Link | Rule | Status |
|---|---|---|
| Concept → Domain | Nearest preceding heading in Sheet1 | direct |
| History → Concept | "Matching concept in Sheet1" equals a concept name exactly | direct |
| Person → Concept (`map-match-column`) | The person's Map Originators row has a matching concept | direct |
| Person → Concept (`originator-note-exact-name`) | The person's full name appears, on word boundaries, in the concept's originator note | inferred |
| Originator record → Concept | Concept name equals exactly | direct |
| People row ↔ Map name | Identical strings only (2 cases: Yaneer Bar-Yam, Uri Alon) | merged, reported |

Not done on purpose: fuzzy name matching, splitting multi-person cells ("Paul Erdős & Alfréd Rényi"), matching hyphen or initial variants ("Tien Yien Li" vs "Tien-Yien Li", "Charles Bennett" vs "Charles H. Bennett"). Near matches are listed in the report and on the pages.

### Concept content (`content.json`)

Built by `scripts/build_content.py` from `data/supplement/concept_content.csv`, `concept_sources.csv`, `person_links.csv`, `wikipedia_cache.json` and `source_cache.json`; never changes `concepts.json`.

`concepts[conceptId]`: `summary` (editorial, unverified), exactly one of `wikipedia { title, url, description, extract, revisionId, fetched }` (row from `concept_content.csv`) or `source { kind: work|sep, id, title, authors[], year, venue, publisher, workType, revised, url, fetched }` (row from `concept_sources.csv`; citation metadata only, `url` on doi.org, arxiv.org/abs or plato.stanford.edu) — the other is `null`; `linkCorrection { originalUrl, originalStatus, originalResolvedTitle, correctedUrl } | null`, `diagram | null`, `people[]` (names), `originatorNote | null`, `provenance`.
`people[name]`: `researcherId | null` (identical-name match only), `wikipedia { title, url, description } | null`, `provenance`.

## Reports (`data/reports/`)

- `import_report.json` — counts, duplicate concept names, missing fields, unmatched originator and historical records, map rows without a matching concept, ambiguous researcher matches, exact-name merges, stale formula values, skipped rows.
- `url_check.json` — per-URL Wikipedia status (optional).
- `content_report.json` — concepts with content (and how many from other sources), link corrections, coverage per domain.
- `validation_report.{json,md}` — independent recount, 28 integrity checks, invalid URLs, graph integrity violations.

Current findings: 0 unmatched originator records, 0 graph violations, 1 missing field (Map Originators row 105 names no person), 2 ambiguous name pairs, 273 concept URLs with no article.

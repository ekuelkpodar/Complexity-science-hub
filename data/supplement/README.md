# Supplement

Editorial additions to the workbook data. `scripts/import_excel.py` merges these files after the workbook rows (`npm run data`).

| File | Columns |
|---|---|
| `domains.csv` | `order, domain` |
| `concepts.csv` | `domain, concept, wikipedia_url, originators` |
| `people.csv` | `name, group, field, key_contribution` |
| `history.csv` | `track, topic, matching_concept, originator, contribution, era` |
| `concept_content.csv` | `concept, wikipedia_title, summary, diagram, people, originator_note` — read by `scripts/build_content.py` |
| `person_links.csv` | `name, wikipedia_title` — verified biography articles for people credited in `concept_content.csv` |
| `wikipedia_cache.json` | Written by `scripts/fetch_wikipedia.py` (network): canonical title, ids, revision, short description, disambiguation flag and lead text of every article used |

Rules:

- These records were compiled from general knowledge of the field and are **not verified against primary sources**. The site labels them "Supplement".
- A row never overrides the workbook. A concept whose name already exists, or a profile for a person who already has one, is skipped and listed in `data/reports/import_report.json`.
- `domain` and `matching_concept` must be exact names of an existing domain or concept (workbook or supplement). `originator` in `history.csv` must have a profile.
- Use a person's name exactly as it appears elsewhere; people are only ever matched on identical names.
- `era` is the approximate decade of the cited work, using the labels already in the file.
- After adding `wikipedia_url` values run `python3 scripts/check_urls.py` and fix or blank any that do not resolve.

Concept content:

- `wikipedia_title` is the article the summary is grounded in. It must be in the cache with status `ok` or `redirect` (not missing, not a disambiguation page). Run `python3 scripts/fetch_wikipedia.py` after adding titles (`npm run data:wikipedia` does both steps).
- `summary` paraphrases that article (chiefly its lead); it adds no facts, dates or attributions that the article does not state. The site labels it "Editorial summary · unverified" and shows the article's lead verbatim beside it.
- `people` is `;`-separated; each name must be in `person_links.csv`, spelled exactly as elsewhere in the data so it links to the researcher page. Check that the cached `description` identifies the right person.
- `originator_note` only for concepts that have no originator note in the workbook or `concepts.csv`; the build fails otherwise.
- `diagram` is an optional key of a schematic in `src/components/concepts/canonical-diagrams.tsx`, used only where the concept has a well-known canonical picture.
- When the article differs from the concept's recorded link (missing, disambiguation or another article), `build_content.py` records a link correction; the page shows the corrected link and keeps the recorded one. `data/reports/content_report.json` lists corrections and coverage per domain.

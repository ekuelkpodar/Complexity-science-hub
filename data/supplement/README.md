# Supplement

Editorial additions to the workbook data. `scripts/import_excel.py` merges these files after the workbook rows (`npm run data`).

| File | Columns |
|---|---|
| `domains.csv` | `order, domain` |
| `concepts.csv` | `domain, concept, wikipedia_url, originators` |
| `people.csv` | `name, group, field, key_contribution` |
| `history.csv` | `track, topic, matching_concept, originator, contribution, era` |

Rules:

- These records were compiled from general knowledge of the field and are **not verified against primary sources**. The site labels them "Supplement".
- A row never overrides the workbook. A concept whose name already exists, or a profile for a person who already has one, is skipped and listed in `data/reports/import_report.json`.
- `domain` and `matching_concept` must be exact names of an existing domain or concept (workbook or supplement). `originator` in `history.csv` must have a profile.
- Use a person's name exactly as it appears elsewhere; people are only ever matched on identical names.
- `era` is the approximate decade of the cited work, using the labels already in the file.
- After adding `wikipedia_url` values run `python3 scripts/check_urls.py` and fix or blank any that do not resolve.

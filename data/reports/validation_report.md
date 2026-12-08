# Data validation report

Overall: **PASS**

## Imported record counts

| Dataset | Workbook recount | Processed |
|---|---:|---:|
| conceptEntries | 442 | 442 |
| distinctConcepts | 427 | 427 |
| domains | 26 | 26 |
| historicalContributions | 233 | 233 |
| originatorRecords | 326 | 326 |
| researcherProfiles | 115 | 115 |
| tracks | 5 | 5 |

## Checks

- [x] count:conceptEntries workbook=442 processed=442
- [x] count:distinctConcepts workbook=427 processed=427
- [x] count:domains workbook=26 processed=26
- [x] count:historicalContributions workbook=233 processed=233
- [x] count:originatorRecords workbook=326 processed=326
- [x] count:researcherProfiles workbook=115 processed=115
- [x] count:tracks workbook=5 processed=5
- [x] workbook unchanged since import
- [x] every concept entry preserved
- [x] domain order is 1..N
- [x] unique concept slugs
- [x] unique domain slugs
- [x] unique researcher slugs
- [x] unique concept ids
- [x] concept records carry provenance
- [x] unique domain ids
- [x] domain records carry provenance
- [x] unique researcher ids
- [x] researcher records carry provenance
- [x] unique history ids
- [x] history records carry provenance
- [x] unique originator ids
- [x] originator records carry provenance
- [x] unique track ids
- [x] track records carry provenance
- [x] no dangling cross-references []
- [x] all reference URLs use http(s) []
- [x] graph integrity 0 violations

## Findings

- Concept names with more than one source entry: 14 (grouped into one page each; all entries kept)
- Missing fields: 1
- Originator records with no matching concept: 0
- Map rows naming a Sheet1 concept that does not exist: 0
- Map rows with an empty 'Matching concept in Sheet1' cell (kept, shown unlinked): 99
- Near-identical researcher names kept separate: 2 Charles Bennett / Charles H. Bennett; J. Doyne Farmer / Doyne Farmer
- Names identical in People and Map Originators (treated as one person): 2 Yaneer Bar-Yam, Uri Alon
- Cached formula values that disagree with a recomputation: 0
- Malformed URLs: 0
- Wikipedia network check: {'missing': 273, 'ok': 41, 'redirect': 104, 'disambiguation': 9}
- Graph: 2132 nodes, 2529 edges, 0 integrity violations

  - Missing `Originator / key figure` at Map Originators row 105 (Systems Dynamics/Evolution)

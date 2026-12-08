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

## Supplement (data/supplement/*.csv)

| Dataset | Records |
|---|---:|
| concepts | 462 |
| domains | 5 |
| researcherProfiles | 467 |
| newPeople | 336 |
| profilesForWorkbookMapFigures | 131 |
| historicalContributions | 465 |
| originatorRecords | 421 |
| tracks | 2 |
| skippedRows | 0 |

## Totals shown on the site

| Dataset | Records |
|---|---:|
| conceptEntries | 904 |
| distinctConcepts | 889 |
| domains | 31 |
| historicalContributions | 698 |
| researcherProfiles | 582 |
| mapOnlyFigures | 98 |
| peopleRecordsTotal | 680 |
| originatorRecords | 747 |
| tracks | 7 |
| eras | 10 |
| conceptsWithMultipleEntries | 14 |
| conceptsWithHistoricalContributions | 362 |
| conceptsWithOriginatorRecords | 747 |
| historyRowsWithoutMatchingConcept | 140 |
| formulaGeneratedConceptUrls | 304 |

## Checks

- [x] count:conceptEntries workbook=442 processed=442
- [x] count:distinctConcepts workbook=427 processed=427
- [x] count:domains workbook=26 processed=26
- [x] count:historicalContributions workbook=233 processed=233
- [x] count:originatorRecords workbook=326 processed=326
- [x] count:researcherProfiles workbook=115 processed=115
- [x] count:tracks workbook=5 processed=5
- [x] supplement:domains
- [x] supplement:concepts
- [x] supplement:profiles
- [x] supplement:history
- [x] supplement history rows match an existing concept or leave the cell empty []
- [x] supplement history originators all have a profile
- [x] supplement files unchanged since import
- [x] workbook records intact:distinctConcepts
- [x] workbook records intact:domains
- [x] workbook records intact:historicalContributions
- [x] workbook records intact:originatorRecords
- [x] workbook profiles intact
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
- Names identical in People and Map Originators (treated as one person): 108 George Cowan, David Pines, Stafford Beer, Gordon Pask, Russell Ackoff, C. West Churchman, Peter Senge, Christopher Alexander, Jane Jacobs, Yaneer Bar-Yam, Leo Kadanoff, Kenneth Wilson, Giorgio Parisi, John Hopfield, René Thom, Christopher Zeeman, David Ruelle, Floris Takens, Edward Ott, Celso Grebogi, Lars Onsager, Rolf Landauer, Charles Bennett, Edwin Jaynes, Christopher Jarzynski, William Bialek, Naftali Tishby, Jorma Rissanen, Konrad Zuse, Edward Fredkin, Tommaso Toffoli, Matthew Cook, Cosma Shalizi, Aaron Clauset, Steven Brunton, Herbert Jaeger, George Sugihara, Mark Newman, Santo Fortunato, Alex Arenas, Federico Battiston, Ronald Burt, Uri Alon, Iain Couzin, Deborah Gordon, Thomas Seeley, Pierre-Paul Grassé, Dirk Helbing, Alex Pentland, Damon Centola, Sinan Aral, James Fowler, Manfred Eigen, Peter Schuster, Walter Fontana, Eörs Szathmáry, Kevin Laland, Andreas Wagner, Simon Levin, Joel Cohen, Stephen Carpenter, Stephen Hubbell, Richard Levins, Robert MacArthur, James Brown, Timothy Lenton, Johan Rockström, Brian Walker, Lance Gunderson, Karl Friston, Giulio Tononi, Erik Hoel, Olaf Sporns, John Beggs, Dietmar Plenz, Michael Levin, Sara Walker, Lee Cronin, Jean-Philippe Bouchaud, Didier Sornette, Hyman Minsky, Paul David, Eric Beinhocker, Herbert Gintis, Karl Sigmund, William Hamilton, Damien Challet, Yi-Cheng Zhang, Morris DeGroot, Rainer Hegselmann, Robert Merton, Kathleen Carley, Peter Turchin, Joseph Tainter, Jack Goldstone, Ian Morris, Horst Rittel, James March, Karl Weick, Charles Perrow, Nancy Leveson, David Woods, Sidney Dekker, Richard Cook, Erik Hollnagel, Jens Rasmussen, Todd La Porte, Nassim Nicholas Taleb
- Cached formula values that disagree with a recomputation: 0
- Malformed URLs: 0
- Wikipedia network check: {'missing': 273, 'ok': 433, 'redirect': 114, 'disambiguation': 9}
- Graph: 4561 nodes, 6151 edges, 0 integrity violations

  - Missing `Originator / key figure` at Map Originators row 105 (Systems Dynamics/Evolution)

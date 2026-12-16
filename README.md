# Complexity Atlas

**Explore the science of complexity.** An interactive encyclopedia, researcher directory, historical archive, knowledge graph and simulation laboratory for complex systems science, generated from the workbook `Complex Systems.xlsx` and an editorial supplement (`data/supplement/*.csv`) that extends it.

| Dataset | Workbook | Supplement | Total |
|---|---:|---:|---:|
| Distinct concepts (one page each) | 427 | 462 | 889 |
| Scientific domains | 26 | 5 | 31 |
| Researcher profiles | 115 | 467 | 582 |
| Further people named only on the map | 98 | — | 98 |
| Historical contributions | 233 | 465 | 698 |
| Originator records | 326 | 421 | 747 |
| Research tracks | 5 | 2 | 7 |
| Knowledge graph | | | 4,561 nodes · 6,151 links |

The workbook has 442 concept entries for its 427 concepts. Of the 467 supplement profiles, 336 are people the workbook does not mention and 131 give a field, group and key contribution to people the workbook names only on its map (which is why "map only" drops from 229 to 98).

### The supplement

`data/supplement/{domains,concepts,people,history}.csv` hold records that are not in the workbook. They were compiled for this site from general knowledge of the field and have **not** been checked line by line against primary sources: treat names, years and attributions as pointers to verify. The pipeline merges them after the workbook rows and never lets them replace a workbook value; a row whose concept or profile already exists is skipped and reported. Every supplement record has `source: "supplement"`, shows a "Supplement" label in the UI and gives its CSV file and row as provenance. Edit the CSVs and run `npm run data` to change them.

These figures are recomputed from the workbook by `npm run data`; see `data/reports/validation_report.md`.

## Features

| Section | Route | What it does |
|---|---|---|
| Concept Atlas | `/concepts` | Searchable, sortable, paginated encyclopedia with a domain sidebar; one permanent page per concept |
| Scientific Domains | `/domains` | The 26 domains in workbook order, each with its concepts, linked people, history and related domains |
| Researchers | `/researchers` | Directory filterable by name, group, field and record type; a page per person |
| History | `/history` | Track × era timeline with filters over the 233 map contributions |
| Originators | `/originators` | Attribution notes searchable by concept and by originator |
| Knowledge Graph | `/graph` | Cytoscape explorer with search, filters, depth, expand, fullscreen and JSON export |
| Simulation Laboratory | `/simulations` | 20 models: Game of Life, Lorenz attractor, boids, logistic map, SIR network contagion, Kuramoto synchronization, Lotka–Volterra, Schelling segregation, Gray–Scott reaction–diffusion, Ising model, BTW sandpile, Watts–Strogatz and Barabási–Albert networks, Motter–Lai cascading failures, spatial Prisoner's Dilemma, NK landscapes, percolation, threshold adoption, evolving foragers, minority game |
| Learning Paths | `/learning` | 11 editorial reading orders with progress saved in the browser |
| Research Resources | `/resources` | Curated outbound links to institutions, archives, tools and datasets |
| Search | `/search`, Cmd/Ctrl+K | Fuzzy client-side search across every entity type |

Stack: Next.js 16 (App Router, static export), React 19, TypeScript (strict), Tailwind CSS 4, Zod, Fuse.js, Cytoscape.js, D3, Recharts, KaTeX, Framer Motion; Python with pandas and openpyxl for ingestion; Vitest and Playwright for tests.

## Quick start

Requirements: Node.js 20+ and, only if you want to re-process the workbook, Python 3.10+.

```bash
npm install
npm run dev            # http://localhost:3000
```

The processed JSON is committed, so the site builds without Python.

## Processing the workbook

```bash
pip install -r scripts/requirements.txt   # pandas, openpyxl
npm run data
```

This runs, in order:

1. `scripts/import_excel.py` — reads the four worksheets read-only and writes `data/processed/{concepts,domains,researchers,history,originators,tracks,metadata}.json` plus `data/reports/import_report.json`.
2. `scripts/build_graph.py` — writes `data/processed/graph.json`.
3. `scripts/validate_data.py` — recounts the workbook independently with pandas, runs integrity checks and writes `data/reports/validation_report.{json,md}`. Exits non-zero on failure.

Optional, needs network: `npm run data:check-urls` asks the Wikipedia API whether each concept link exists and records the status shown on concept pages.

### Updating the dataset

Edit `Complex Systems.xlsx` (the pipeline never writes to it), run `npm run data`, review `data/reports/validation_report.md`, then `npm test && npm run build`. Unit tests that pin specific counts or names will tell you what changed.

## Tests

```bash
npm run lint
npm run typecheck
npm test               # 63 Vitest unit tests
npm run build          # required before e2e
npx playwright install chromium   # first time only
npm run test:e2e       # 55 Playwright tests against ./out (desktop + mobile)
```

## Production build and deployment

```bash
npm run build          # static export in ./out
npm start              # serves ./out on http://localhost:3000 — open it in your browser
```

The output is plain static files. Vercel, Cloudflare Pages, GitHub Pages and Docker are covered in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Set `NEXT_PUBLIC_SITE_URL` to the public origin (used for canonical URLs and the sitemap) and `NEXT_PUBLIC_BASE_PATH` when hosting under a sub-path.

## What is and is not in the atlas

- Everything about concepts, domains, people and history comes from the workbook or the supplement, with the worksheet or CSV file and the row shown on the page.
- Neither source has definitions, equations, applications or literature citations, so concept pages show none. Those fields are labelled as awaiting verified content.
- Workbook attribution notes, era labels and links are reproduced as recorded. 273 of the 427 workbook concept Wikipedia links did not resolve when checked; they are shown unchanged with a warning and a search link. Supplement links were checked at build time and the ones that did not resolve were removed.
- Workbook eras are approximate map periods; supplement eras are the approximate decade of the cited work.
- Learning paths, simulation write-ups and the resource list are editorial additions and are labelled as such.

## Project structure

```text
Complex Systems.xlsx     source workbook (never modified by the pipeline)
scripts/                 Python ingestion, graph build, validation, URL check
data/processed/          generated JSON consumed by the site
data/reports/            import, validation and URL-check reports
src/app/                 routes (App Router)
src/components/          UI by area: layout, search, concepts, graph, simulations…
src/lib/                 data access, search, graph and simulation engines
tests/unit, tests/e2e    Vitest and Playwright tests
docs/                    architecture, data model, ontology, deployment, roadmap
```

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — structure, rendering model, extension points
- [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) — entities, IDs, slugs, matching rules, reports
- [`docs/ONTOLOGY.md`](docs/ONTOLOGY.md) — graph node and relationship types
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — hosting options
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — status, known limitations, future integrations
- [`CLAUDE.md`](CLAUDE.md) — conventions for contributors and coding agents

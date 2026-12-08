# Complexity Atlas

**Explore the science of complexity.** An interactive encyclopedia, researcher directory, historical archive, knowledge graph and simulation laboratory for complex systems science, generated entirely from the workbook `Complex Systems.xlsx`.

| Dataset | Records |
|---|---:|
| Concept entries (Sheet1) | 442 |
| Distinct concepts (one page each) | 427 |
| Scientific domains | 26 |
| Researcher profiles (People) | 115 |
| Further people named only on the map | 229 |
| Historical contributions (Map Originators) | 233 |
| Originator records (Concept Originators) | 326 |
| Research tracks | 5 |
| Knowledge graph | 2,132 nodes · 2,529 links |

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
| Simulation Laboratory | `/simulations` | Game of Life, Lorenz attractor, boids, logistic map, SIR network contagion |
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

- Everything about concepts, domains, people and history comes from the workbook, with the worksheet and row shown on the page.
- The workbook has no definitions, equations, applications or literature citations, so concept pages show none. Those fields are labelled as awaiting verified content.
- Attribution notes, era labels and links are reproduced as recorded. 273 of the 427 concept Wikipedia links did not resolve when checked; they are shown unchanged with a warning and a search link.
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

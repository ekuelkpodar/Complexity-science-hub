# Architecture

## Overview

```
Complex Systems.xlsx ──scripts/*.py──▶ data/processed/*.json ──Next.js build──▶ out/ (static HTML, JS, JSON)
                                   └─▶ data/reports/*  (validation)
```

There is no runtime server. Everything is prerendered; interactivity runs in the browser.

## Layers

| Layer | Location | Responsibility |
|---|---|---|
| Ingestion | `scripts/import_excel.py`, `build_graph.py`, `build_content.py`, `validate_data.py`, `check_urls.py`, `fetch_wikipedia.py`, `fetch_sources.py` | Workbook → normalized JSON, graph, concept content, reports |
| Schemas and types | `src/lib/data/schemas.ts`, `src/types` | Zod schemas; TypeScript types are inferred from them |
| Data access | `src/lib/data/index.ts` (`server-only`) | Parses JSON once at build, exposes lookups and derived relations |
| View models | `src/lib/data/cards.ts` | Slim props passed to client components |
| Editorial content | `src/lib/data/{learning,resources,featured}.ts`, `src/lib/simulations/registry.ts` | Hand-written content, validated against the dataset by tests |
| Domain logic | `src/lib/search`, `src/lib/graph`, `src/lib/simulations` | Pure, framework-free, unit-tested |
| Routes | `src/app` | Server components; static params for every entity |
| Components | `src/components/{layout,ui,search,concepts,researchers,history,graph,simulations,learning,charts,home}` | UI |

## Rendering model

- `next.config.ts` sets `output: "export"` and `trailingSlash: true`. 1,645 pages are generated (889 concepts, 680 people, 31 domains, 11 learning paths, 20 simulations and the section pages).
- Two JSON files are prerendered by route handlers and fetched lazily on the client: `/data/search-index.json` (≈3,060 documents for Fuse.js) and `/data/graph.json` (full graph with provenance).
- List pages (Concept Atlas, Researchers, History, Originators, Search) are client components fed by server-computed props. Their state lives in URL query parameters, so views are shareable.
- Heavy widgets load on demand: Cytoscape via dynamic `import()` inside an effect; each simulation via `next/dynamic` with `ssr: false`.

## Libraries and where they are used

| Library | Use |
|---|---|
| Fuse.js | Global search (palette and `/search`) |
| Cytoscape.js | Knowledge graph explorer |
| D3 (`d3-force`) | Homepage decorative network |
| Recharts | Domain bar chart; population charts in Life and Contagion |
| Canvas API | All twenty simulations |
| KaTeX | Equations on simulation pages, rendered at build time |
| Radix Dialog, CVA, tailwind-merge | shadcn-style UI primitives in `src/components/ui` |
| Framer Motion | Scroll-in reveal on the homepage (disabled under reduced motion) |

## Security and privacy

- Workbook values are rendered as text by React; no workbook value is ever injected as HTML.
- URLs are validated at import (`is_safe_http_url`), by Zod, and again at render (`safeExternalUrl`); only `http(s)` becomes a link.
- No cookies, analytics, third-party scripts or fonts (fonts are bundled from `@fontsource`). Learning progress is stored in `localStorage` only.

## Extension points

| Future integration | Where it plugs in |
|---|---|
| PostgreSQL | Replace the JSON imports in `src/lib/data/index.ts` with a repository that returns the same types; the import script can emit SQL from the same normalized records |
| Neo4j | `graph.json` is already a typed property graph: nodes → labels, edges → relationships with `provenance`, `matchingMethod`, `verificationStatus` properties |
| Qdrant / embeddings | Index the documents produced by `src/lib/search/build-index.ts`; swap `runSearch` for a hybrid query |
| RDF/OWL, SHACL | `docs/ONTOLOGY.md` maps directly to classes and properties; the Zod schemas are the SHACL shapes |
| OpenAlex, Crossref, Semantic Scholar, arXiv, Wikidata | New enrichment scripts beside `check_urls.py`, writing to `data/reports` or an `enrichment/` dataset with their own provenance, never overwriting workbook values |

Moving from static export to a server deployment only requires removing `output: "export"`; no page depends on export-only behaviour.

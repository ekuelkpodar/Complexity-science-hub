# Complexity Atlas — project conventions

Static Next.js (App Router) site generated from `Complex Systems.xlsx` plus the editorial supplement in `data/supplement/*.csv`. Read `docs/ARCHITECTURE.md` and `docs/DATA_MODEL.md` before structural changes.

## Commands

```bash
npm run data        # workbook + data/supplement/*.csv → data/processed/*.json + data/reports/* (Python 3, pandas, openpyxl)
npm run dev         # development server
npm run lint && npm run typecheck && npm test
npm run build       # static export to ./out
npm run test:e2e    # Playwright against ./out — run `npm run build` first
```

## Non-negotiable rules

1. **Never modify `Complex Systems.xlsx`.** The pipeline opens it read-only. Edit data by editing the workbook yourself and re-running `npm run data`.
2. **Never hand-edit `data/processed/*.json`.** They are build artefacts of `scripts/`.
3. **Do not invent scientific content.** No generated definitions, equations, citations, dates or relationships for workbook entities. A field with no source is omitted or shown with `AwaitingContent`. New concepts, people, history rows and attribution notes go only in `data/supplement/*.csv` (added at the owner's request), never into workbook-sourced records.
   - Supplement records carry `source: "supplement"`, provenance `{ workbook: "data/supplement", worksheet: "<file>.csv", row }` and a visible "Supplement" label (`SourceBadge`). They are unverified pointers, and the UI says so.
   - The supplement never overrides the workbook: a row whose concept name/slug or person profile already exists is skipped and listed in `import_report.json` (`supplementSkippedRows`). A person named only on the workbook map may gain a supplement profile (`profileSource: "supplement"`) on an identical name.
   - Supplement Wikipedia links must resolve: run `python3 scripts/check_urls.py`, then fix or blank any that are missing.
   - Concept descriptions (owner-approved): `data/supplement/concept_content.csv` may give a concept an **editorial summary** that must paraphrase the cited Wikipedia article's lead (cached in `wikipedia_cache.json` by `scripts/fetch_wikipedia.py`), never add facts beyond it, and is labelled "Editorial summary · unverified". The verbatim lead excerpt is shown with attribution, revision, retrieval date and CC BY-SA 4.0. `people` names must have a row in `person_links.csv` whose article is that person's biography. `originator_note` is allowed only when the source data has none. When the article differs from the recorded link, the page shows it as a correction and keeps the recorded link visible.
   - Other sources (owner-approved): a concept with no suitable Wikipedia article may instead get a row in `data/supplement/concept_sources.csv` (one file per concept, never both). Its summary paraphrases the published abstract or description of the **originating work** the source data names (`work`, `doi:` or `arXiv:` id) or a **Stanford Encyclopedia of Philosophy** entry (`sep`, entry slug), adds nothing beyond it, and is labelled "Editorial summary · unverified". `scripts/fetch_sources.py` caches citation metadata only (`source_cache.json`); the abstract or entry text is never stored in the repo or shown on the site, which displays the citation, a DOI/arXiv/SEP link and the retrieval date. A concept whose originating work has no reachable abstract stays empty.
4. **Do not silently correct the source.** Questionable attributions, era labels and dead links are shown as recorded, with a visible note where a check failed.
5. **Every record keeps provenance** (`workbook`, `worksheet`, `row`) and a `source` (`workbook` | `supplement`). Every graph edge also has `matchingMethod` and `verificationStatus` (`direct-workbook` | `supplement` | `inferred`).
6. **People are merged only on identical names.** Near matches go in `possibleSameAs` and the validation report; multi-person cells (`isGroupLabel`) are never split.
7. **Workbook era labels are approximate map periods**, never birth, discovery or publication dates. Supplement era labels are the approximate decade of the cited work. `eraSortKey` exists only to order columns.
8. **Counts in the UI are computed** from the data (`stats`, `stats.workbook`, `stats.supplement`, `metadata.counts`), never typed in.
9. Editorial content (learning paths, simulation text, resources, featured lists) lives in `src/lib/data/{learning,resources,featured}.ts` and `src/lib/simulations/registry.ts`, must reference only concept names that exist (unit-tested), and is labelled editorial in the UI.

## Architecture decisions

- `output: "export"` with `trailingSlash`. No server, database, auth or external API at runtime. Anything interactive is a client component reading props or the two prerendered JSON routes (`/data/search-index.json`, `/data/graph.json`).
- `src/lib/data/index.ts` is `server-only`, validates JSON with Zod at build time and is the single seam for a future database. Client components receive slim, serialisable props (`src/lib/data/cards.ts`).
- Filters, sort and pagination live in the URL through `useUrlParams` / `useUrlText` (`src/lib/use-url-state.ts`). Any component using them must sit inside `<Suspense>`.
- Fetches of site-served files go through `withBase()` so sub-path hosting works.
- External links: only via `safeExternalUrl()` and with `rel="noopener noreferrer"`.
- Styling: Tailwind v4 tokens declared in `src/app/globals.css` (`bg-bg`, `bg-panel`, `border-line`, `text-ink`, `text-muted`, `text-accent`, `text-accent-2`, `text-warn`). Headings use the serif face, data labels the mono face (`.eyebrow`). No gradients beyond the hero grid mask.
- Grid layouts that can hold wide children need `[&>*]:min-w-0`; Cytoscape's container must be sized with `size-full`, not `absolute inset-0` (Cytoscape forces `position: relative`).
- `next/dynamic` options must be inline object literals.
- Simulations: pure engine in `src/lib/simulations/*.ts` (seeded RNG, unit-tested) + canvas component in `src/components/simulations/` + entry in `registry.ts` and `simulation-host.tsx`. Registry text must describe what the code actually does.
- Accessibility: WCAG 2.2 AA target. Label every control, keep visible focus, honour `prefers-reduced-motion`, give canvases a text alternative.

## Testing expectations

Unit tests (`tests/unit`) cover data integrity, search, graph traversal, utilities and simulation engines. E2E tests (`tests/e2e`) cover every route, filters/sort/pagination, search, graph, the five simulations, learning progress and mobile overflow. Add a test with every behaviour change.

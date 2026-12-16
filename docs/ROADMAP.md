# Roadmap

## Status of the initial release

| Phase | Scope | Status |
|---|---|---|
| 1 Foundation | Workbook inspection, ingestion pipeline, validation, Next.js app, design system | Done |
| 2 Core website | Homepage, Concept Atlas, 26 domain pages, 427 concept pages, researcher directory and 344 pages, history explorer, originator explorer, global search | Done |
| 3 Scientific intelligence | Graph schema and generation, interactive explorer, cross-entity links, provenance | Done |
| 4 Interactive education | Twenty simulations, 11 learning paths, research resources | Done |
| 5 Production readiness | SEO (metadata, canonical, Open Graph, sitemap, robots, JSON-LD), accessibility, responsive layouts, 69 unit and 59 e2e tests, deployment docs | Done |

## Known limitations

- **Content depth.** Concept pages have no definitions, explanations, formulas, applications or literature references because the workbook has none. Domain pages have no overview text.
- **Wikipedia links.** 273 of 427 concept links have no article at the recorded address (most are formula-generated Title_Case guesses), 9 hit disambiguation pages. Shown unchanged with a warning.
- **People.** 229 people are known only by name and map rows. Hyphen and initial variants of the same name are not merged, so a few individuals have two pages (flagged where detected).
- **History.** 99 of 233 map rows have no matching atlas concept. Eras are coarse map periods.
- **Supplement.** The 462 concepts, 467 profiles and 465 history rows in `data/supplement` were compiled from general knowledge and are unverified; attributions and years need checking against primary sources. 101 workbook concepts still have no originator note (most are broad topics without a single originator).
- **Accessibility.** The Game of Life grid is editable by pointer only (Randomise and Clear work from the keyboard). The graph canvas is not screen-reader navigable; the "Nodes in view" list and details panel are the accessible alternative. No formal WCAG audit with assistive technology has been carried out.
- **Deployment artefacts.** `Dockerfile` and the GitHub Pages workflow are provided but were not executed during implementation.
- **Row-based IDs.** History and originator IDs change if rows are inserted above them in the workbook.
- **Build size.** The export is about 105 MB, mostly per-page RSC payloads.

## Next steps

### Content
- Verified definitions and references per concept, stored in a separate, sourced dataset (never in the workbook-derived files), each with citation and reviewer.
- Correct Wikipedia article titles, recorded as an override table so the original value stays visible.
- Reviewed identity resolution for people (Wikidata QIDs / ORCID).

### Simulations
All fifteen models previously registered as planned are implemented (Kuramoto, predator–prey, Schelling, reaction–diffusion, Ising, sandpile, Watts–Strogatz, Barabási–Albert, cascading failures, evolutionary games, NK landscapes, percolation, innovation diffusion, artificial life, minority game). Possible extensions: interdependent-network cascades, SIS and SEIR variants, Sznajd/voter opinion models, and a fundamentalist–chartist price model.

### Platform integrations (none implemented)
- **PostgreSQL** as system of record; **Neo4j** for graph queries and network analytics (centrality, communities); **Qdrant** for semantic and hybrid search over concept text and embeddings.
- **RDF/OWL** export of the ontology with **SHACL** validation.
- **OpenAlex, Crossref, Semantic Scholar, arXiv, PubMed** for literature and citation networks; **Wikidata SPARQL** for identifiers and dates.
- **GraphRAG** and research agents for sourced question answering and automated literature reviews, with citations mandatory in every answer.
- Knowledge-graph embeddings and research recommendation.
- Mathematical modelling notebooks linked from concept pages.

See `docs/ARCHITECTURE.md` for where each of these attaches.

import { z } from "zod";

/** Zod schemas for the JSON produced by scripts/import_excel.py and scripts/build_graph.py. */

/**
 * Where a record comes from: the source workbook, or the editorial supplement
 * in data/supplement/*.csv that extends it.
 */
export const sourceSchema = z.enum(["workbook", "supplement"]);

export const provenanceSchema = z.object({
  workbook: z.string(),
  worksheet: z.string(),
  row: z.number().int().positive(),
});

export const referenceSchema = z.object({
  url: z.string().regex(/^https?:\/\//),
  kind: z.enum(["wikipedia-article", "wikipedia-search"]),
  generatedByFormula: z.boolean(),
  status: z.enum(["unchecked", "ok", "redirect", "missing", "disambiguation"]),
  resolvedTitle: z.string().nullish(),
  /** Absent on workbook references. */
  source: sourceSchema.optional(),
});

export const matchLinkSchema = z.object({
  method: z.enum(["map-match-column", "originator-note-exact-name", "supplement-history-row"]),
  /** "direct": stated by a workbook row. "supplement": stated by a supplement row. "inferred": exact-name match in an attribution note. */
  status: z.enum(["direct", "supplement", "inferred"]),
  provenance: z.array(provenanceSchema).min(1),
});

export const conceptSourceEntrySchema = provenanceSchema.extend({
  domainId: z.string(),
  wikipediaUrl: z.string().nullable(),
  wikipediaUrlGeneratedByFormula: z.boolean(),
  mapLinkedResearchers: z.string().nullable(),
  originatorNotes: z.string().nullable(),
});

export const conceptSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  source: sourceSchema,
  sourceOrder: z.number().int(),
  domainIds: z.array(z.string()).min(1),
  researcherIds: z.array(z.string()),
  researcherLinks: z.array(matchLinkSchema.extend({ researcherId: z.string() })),
  historicalContributionIds: z.array(z.string()),
  originatorRecordIds: z.array(z.string()),
  references: z.array(referenceSchema),
  sourceEntries: z.array(conceptSourceEntrySchema).min(1),
});

export const domainSchema = z.object({
  id: z.string(),
  slug: z.string(),
  order: z.number().int(),
  name: z.string(),
  source: sourceSchema,
  sourceLabel: z.string(),
  conceptIds: z.array(z.string()),
  entryCount: z.number().int(),
  provenance: z.array(provenanceSchema).min(1),
});

export const researcherSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  /** "profile": has group, field and key contribution. "map-figure": named only in Map Originators. */
  kind: z.enum(["profile", "map-figure"]),
  /** Where the person is first recorded. */
  source: sourceSchema,
  /** Where the profile fields come from; null for map-only figures. A workbook map figure can carry a supplement profile. */
  profileSource: sourceSchema.nullable(),
  /** True when the source cell names several people in one string; it is never split. */
  isGroupLabel: z.boolean(),
  group: z.string().nullable(),
  field: z.string().nullable(),
  contribution: z.string().nullable(),
  references: z.array(referenceSchema),
  conceptIds: z.array(z.string()),
  conceptLinks: z.array(matchLinkSchema.extend({ conceptId: z.string() })),
  historicalContributionIds: z.array(z.string()),
  originatorRecordIds: z.array(z.string()),
  possibleSameAs: z.array(z.string()),
  namedOnMap: z.boolean(),
  provenance: z.array(provenanceSchema).min(1),
});

export const historySchema = z.object({
  id: z.string(),
  source: sourceSchema,
  trackId: z.string().nullable(),
  trackLabel: z.string().nullable(),
  mapConcept: z.string().nullable(),
  matchingConceptName: z.string().nullable(),
  conceptId: z.string().nullable(),
  originatorName: z.string().nullable(),
  researcherId: z.string().nullable(),
  contribution: z.string().nullable(),
  era: z.string().nullable(),
  eraSortKey: z.number().nullable(),
  eraIsApproximate: z.boolean(),
  reference: referenceSchema.nullable(),
  provenance: z.array(provenanceSchema).min(1),
});

export const originatorSchema = z.object({
  id: z.string(),
  source: sourceSchema,
  conceptName: z.string().nullable(),
  conceptId: z.string().nullable(),
  text: z.string().nullable(),
  attributions: z.array(z.string()),
  mentionedResearcherIds: z.array(z.string()),
  provenance: z.array(provenanceSchema).min(1),
});

export const trackSchema = z.object({
  id: z.string(),
  slug: z.string(),
  order: z.number().int(),
  name: z.string(),
  source: sourceSchema,
  sourceLabel: z.string(),
  contributionIds: z.array(z.string()),
  provenance: z.array(provenanceSchema),
});

export const metadataSchema = z.object({
  workbook: z.string(),
  workbookSha256: z.string(),
  worksheets: z.array(z.string()),
  /** Totals across workbook and supplement. */
  counts: z.record(z.string(), z.number()),
  workbookCounts: z.record(z.string(), z.number()),
  supplement: z.object({
    directory: z.string(),
    files: z.record(z.string(), z.string()),
    counts: z.record(z.string(), z.number()),
  }),
  eras: z.array(z.object({ label: z.string(), sortKey: z.number().nullable(), count: z.number() })),
  researchGroups: z.array(z.string()),
  researchFields: z.array(z.string()),
  urlCheckApplied: z.boolean(),
  notes: z.array(z.string()),
});

export const NODE_TYPES = ["concept", "domain", "researcher", "contribution", "track", "originator", "reference"] as const;
export const EDGE_TYPES = [
  "BELONGS_TO",
  "CONTRIBUTED_TO",
  "ASSOCIATED_WITH",
  "HAS_HISTORICAL_CONTRIBUTION",
  "HAS_ORIGINATOR_RECORD",
  "HAS_REFERENCE",
  "BELONGS_TO_TRACK",
] as const;

export const graphNodeSchema = z.looseObject({
  id: z.string(),
  type: z.enum(NODE_TYPES),
  label: z.string(),
  href: z.string().nullable(),
  domainIds: z.array(z.string()).optional(),
});

export const graphEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  type: z.enum(EDGE_TYPES),
  provenance: z.array(provenanceSchema).min(1),
  matchingMethod: z.string(),
  verificationStatus: z.enum(["direct-workbook", "supplement", "inferred"]),
});

export const graphSchema = z.looseObject({
  nodes: z.array(graphNodeSchema),
  edges: z.array(graphEdgeSchema),
  stats: z.looseObject({ nodes: z.number(), edges: z.number() }),
});

/** data/processed/content.json, written by scripts/build_content.py from data/supplement/concept_content.csv and concept_sources.csv. */
export const DIAGRAM_KEYS = [
  "feedback-loop", "emergence", "hierarchy", "phase-transition", "network", "power-law", "bifurcation",
  "cellular-automaton", "black-box", "order-chaos", "attractor", "adaptive-agents", "fractal", "self-organization",
  "information-channel", "scaling", "fitness-landscape", "tipping-point", "regulation", "complexity-measure",
] as const;

export const wikipediaArticleSchema = z.object({
  title: z.string(),
  url: z.string().regex(/^https:\/\/en\.wikipedia\.org\/wiki\//),
  description: z.string().nullish(),
});

/** Citation of a non-Wikipedia source (data/supplement/concept_sources.csv): metadata only, never its text. */
export const SOURCE_KINDS = ["work", "sep"] as const;
export const citedSourceSchema = z.object({
  kind: z.enum(SOURCE_KINDS),
  id: z.string(),
  title: z.string().min(1),
  authors: z.array(z.string()),
  year: z.number().int().nullish(),
  venue: z.string().nullish(),
  publisher: z.string().nullish(),
  workType: z.string().nullish(),
  revised: z.string().nullish(),
  url: z.string().regex(/^https:\/\/(doi\.org|arxiv\.org\/abs|plato\.stanford\.edu\/entries)\//),
  fetched: z.string(),
});

export const conceptContentSchema = z.object({
  conceptId: z.string(),
  summary: z.string().min(80),
  /** The Wikipedia article the summary paraphrases; null when it paraphrases `source` instead. */
  wikipedia: wikipediaArticleSchema
    .extend({
      extract: z.string(),
      revisionId: z.number().int().nullish(),
      fetched: z.string(),
    })
    .nullable(),
  source: citedSourceSchema.nullable(),
  linkCorrection: z
    .object({
      originalUrl: z.string().nullable(),
      originalStatus: z.string(),
      originalResolvedTitle: z.string().nullish(),
      correctedUrl: z.string(),
    })
    .nullable(),
  diagram: z.enum(DIAGRAM_KEYS).nullable(),
  people: z.array(z.string()),
  originatorNote: z.string().nullable(),
  provenance: provenanceSchema,
}).refine((c) => (c.wikipedia === null) !== (c.source === null), { message: "a summary is grounded in exactly one of wikipedia or source" });

export const personLinkSchema = z.object({
  name: z.string(),
  researcherId: z.string().nullable(),
  wikipedia: wikipediaArticleSchema.nullable(),
  provenance: provenanceSchema,
});

export const contentSchema = z.object({
  license: z.string(),
  concepts: z.record(z.string(), conceptContentSchema),
  people: z.record(z.string(), personLinkSchema),
});

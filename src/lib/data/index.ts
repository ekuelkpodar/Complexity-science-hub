import "server-only";
import { z } from "zod";
import conceptsJson from "@data/concepts.json";
import domainsJson from "@data/domains.json";
import researchersJson from "@data/researchers.json";
import historyJson from "@data/history.json";
import originatorsJson from "@data/originators.json";
import tracksJson from "@data/tracks.json";
import metadataJson from "@data/metadata.json";
import contentJson from "@data/content.json";
import * as s from "./schemas";
import type { Concept, Domain, HistoricalContribution, OriginatorRecord, Researcher, Track } from "@/types";

/**
 * Data access layer. Today it reads the generated JSON at build time; the
 * functions below are the seam where PostgreSQL / Neo4j / Qdrant backed
 * repositories can be substituted later without touching pages.
 */

export const concepts: Concept[] = z.array(s.conceptSchema).parse(conceptsJson);
export const domains: Domain[] = z.array(s.domainSchema).parse(domainsJson);
export const researchers: Researcher[] = z.array(s.researcherSchema).parse(researchersJson);
export const history: HistoricalContribution[] = z.array(s.historySchema).parse(historyJson);
export const originators: OriginatorRecord[] = z.array(s.originatorSchema).parse(originatorsJson);
export const tracks: Track[] = z.array(s.trackSchema).parse(tracksJson);
export const metadata = s.metadataSchema.parse(metadataJson);
/** Editorial summaries, cached Wikipedia leads and verified person links (data/supplement/concept_content.csv). */
export const content = s.contentSchema.parse(contentJson);
export type ConceptContent = z.infer<typeof s.conceptContentSchema>;
export type PersonLink = z.infer<typeof s.personLinkSchema>;
export const contentForConcept = (id: string): ConceptContent | undefined => content.concepts[id];
export const personLink = (name: string): PersonLink | undefined => content.people[name];

function index<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

export const conceptById = index(concepts);
export const domainById = index(domains);
export const researcherById = index(researchers);
export const historyById = index(history);
export const originatorById = index(originators);
export const trackById = index(tracks);

const conceptBySlug = new Map(concepts.map((c) => [c.slug, c]));
const domainBySlug = new Map(domains.map((d) => [d.slug, d]));
const researcherBySlug = new Map(researchers.map((r) => [r.slug, r]));
const conceptByName = new Map(concepts.map((c) => [c.name, c]));

export const getConcept = (slug: string) => conceptBySlug.get(slug);
export const getDomain = (slug: string) => domainBySlug.get(slug);
export const getResearcher = (slug: string) => researcherBySlug.get(slug);
export const getConceptByName = (name: string) => conceptByName.get(name);

export function pick<T>(map: Map<string, T>, ids: readonly string[]): T[] {
  return ids.map((id) => map.get(id)).filter((x): x is T => x !== undefined);
}

/** Resolve an editorial list of concept names to the concepts that exist in the dataset. */
export function conceptsByNames(names: readonly string[]): Concept[] {
  return names.map((n) => conceptByName.get(n)).filter((c): c is Concept => c !== undefined);
}

export const profiledResearchers = researchers.filter((r) => r.kind === "profile");

export const stats = {
  distinctConcepts: metadata.counts.distinctConcepts ?? concepts.length,
  conceptEntries: metadata.counts.conceptEntries ?? 0,
  domains: domains.length,
  researcherProfiles: profiledResearchers.length,
  mapOnlyFigures: researchers.length - profiledResearchers.length,
  historicalContributions: history.length,
  originatorRecords: originators.length,
  tracks: tracks.length,
  /** Records added from data/supplement, counted from the data. */
  supplement: {
    concepts: concepts.filter((c) => c.source === "supplement").length,
    domains: domains.filter((d) => d.source === "supplement").length,
    researcherProfiles: researchers.filter((r) => r.profileSource === "supplement").length,
    newPeople: researchers.filter((r) => r.source === "supplement").length,
    historicalContributions: history.filter((h) => h.source === "supplement").length,
    originatorRecords: originators.filter((o) => o.source === "supplement").length,
  },
  workbook: {
    concepts: concepts.filter((c) => c.source === "workbook").length,
    conceptEntries: metadata.workbookCounts.conceptEntries ?? 0,
    domains: domains.filter((d) => d.source === "workbook").length,
    researcherProfiles: researchers.filter((r) => r.profileSource === "workbook").length,
    historicalContributions: history.filter((h) => h.source === "workbook").length,
    originatorRecords: originators.filter((o) => o.source === "workbook").length,
  },
};

/** Concepts that share at least one workbook-linked researcher with `concept`. */
export function conceptsSharingResearchers(concept: Concept, limit = 8): { concept: Concept; shared: Researcher[] }[] {
  const mine = new Set(concept.researcherIds);
  if (mine.size === 0) return [];
  return concepts
    .filter((other) => other.id !== concept.id)
    .map((other) => ({ concept: other, shared: pick(researcherById, other.researcherIds.filter((id) => mine.has(id))) }))
    .filter((x) => x.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length || a.concept.sourceOrder - b.concept.sourceOrder)
    .slice(0, limit);
}

/** Previous and next concept within a domain, in workbook order. */
export function domainNeighbors(concept: Concept, domain: Domain): { previous?: Concept; next?: Concept } {
  const i = domain.conceptIds.indexOf(concept.id);
  const previousId = i > 0 ? domain.conceptIds[i - 1] : undefined;
  const nextId = i >= 0 ? domain.conceptIds[i + 1] : undefined;
  return {
    previous: previousId ? conceptById.get(previousId) : undefined,
    next: nextId ? conceptById.get(nextId) : undefined,
  };
}

/** Domains that list one or more of the same concepts as `domain`. */
export function relatedDomains(domain: Domain): { domain: Domain; shared: Concept[] }[] {
  const out = new Map<string, Concept[]>();
  for (const concept of pick(conceptById, domain.conceptIds)) {
    for (const otherId of concept.domainIds) {
      if (otherId === domain.id) continue;
      out.set(otherId, [...(out.get(otherId) ?? []), concept]);
    }
  }
  return [...out.entries()]
    .map(([id, shared]) => ({ domain: domainById.get(id)!, shared }))
    .sort((a, b) => b.shared.length - a.shared.length || a.domain.order - b.domain.order);
}

export function domainResearchers(domain: Domain): Researcher[] {
  const ids = new Set<string>();
  for (const concept of pick(conceptById, domain.conceptIds)) concept.researcherIds.forEach((id) => ids.add(id));
  return pick(researcherById, [...ids]).sort((a, b) => a.name.localeCompare(b.name));
}

export function domainHistory(domain: Domain): HistoricalContribution[] {
  const ids = new Set<string>();
  for (const concept of pick(conceptById, domain.conceptIds)) concept.historicalContributionIds.forEach((id) => ids.add(id));
  return pick(historyById, [...ids]);
}

export function conceptOriginatorText(concept: Concept): string | null {
  return pick(originatorById, concept.originatorRecordIds)[0]?.text ?? null;
}

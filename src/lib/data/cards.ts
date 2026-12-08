import "server-only";
import type { ConceptCardData } from "@/components/concepts/concept-card";
import type { HistoryCardData } from "@/components/history/history-card";
import type { Concept, HistoricalContribution } from "@/types";
import { conceptById, conceptOriginatorText, domainById, pick, researcherById, trackById } from "./index";

export function toConceptCard(concept: Concept): ConceptCardData {
  return {
    slug: concept.slug,
    name: concept.name,
    source: concept.source,
    order: concept.sourceOrder,
    domains: pick(domainById, concept.domainIds).map((d) => ({ id: d.id, slug: d.slug, name: d.name })),
    originatorText: conceptOriginatorText(concept),
    entryCount: concept.sourceEntries.length,
    historyCount: concept.historicalContributionIds.length,
    researcherCount: concept.researcherIds.length,
  };
}

export function toHistoryCard(h: HistoricalContribution): HistoryCardData {
  const concept = h.conceptId ? conceptById.get(h.conceptId) : undefined;
  const researcher = h.researcherId ? researcherById.get(h.researcherId) : undefined;
  return {
    id: h.id,
    source: h.source,
    trackSlug: h.trackId ? (trackById.get(h.trackId)?.slug ?? null) : null,
    trackLabel: h.trackLabel,
    mapConcept: h.mapConcept,
    concept: concept ? { slug: concept.slug, name: concept.name } : null,
    originatorName: h.originatorName,
    researcherSlug: researcher?.slug ?? null,
    contribution: h.contribution,
    era: h.era,
    eraSortKey: h.eraSortKey,
    provenance: h.provenance,
  };
}

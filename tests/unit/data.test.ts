import { describe, expect, it } from "vitest";
import {
  conceptById,
  concepts,
  conceptsByNames,
  conceptsSharingResearchers,
  domainById,
  domains,
  getConcept,
  history,
  metadata,
  originators,
  profiledResearchers,
  relatedDomains,
  researcherById,
  researchers,
  stats,
  tracks,
} from "@/lib/data";
import { FEATURED_CONCEPT_NAMES } from "@/lib/data/featured";
import { learningPaths, STAGES } from "@/lib/data/learning";
import { resourceCategories } from "@/lib/data/resources";
import { plannedSimulations, simulations } from "@/lib/simulations/registry";

describe("processed dataset", () => {
  it("passes schema validation and matches the counts recorded at import", () => {
    expect(concepts.length).toBe(metadata.counts.distinctConcepts);
    expect(domains.length).toBe(metadata.counts.domains);
    expect(history.length).toBe(metadata.counts.historicalContributions);
    expect(originators.length).toBe(metadata.counts.originatorRecords);
    expect(profiledResearchers.length).toBe(metadata.counts.researcherProfiles);
    expect(tracks.length).toBe(metadata.counts.tracks);
  });

  it("preserves every source entry when grouping repeated concept names", () => {
    const entries = concepts.reduce((n, c) => n + c.sourceEntries.length, 0);
    expect(entries).toBe(metadata.counts.conceptEntries);
    const coevolution = getConcept("coevolution");
    expect(coevolution?.sourceEntries.length).toBe(3);
    expect(coevolution?.domainIds.length).toBe(3);
    expect(new Set(concepts.map((c) => c.name)).size).toBe(concepts.length);
  });

  it("keeps domains in workbook order with exact names", () => {
    expect(domains.map((d) => d.order)).toEqual(domains.map((_, i) => i + 1));
    expect(domains[0]?.name).toBe("Foundations of Complex Systems");
    expect(domains[25]?.name).toBe("Advanced Networks and Information");
    expect(domains.every((d) => d.sourceLabel === `${d.order}. ${d.name}`)).toBe(true);
  });

  it("has unique, URL-safe slugs", () => {
    for (const list of [concepts, domains, researchers]) {
      const slugs = list.map((x) => x.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
      expect(slugs.every((s) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s))).toBe(true);
    }
  });

  it("has no dangling references between entities", () => {
    for (const c of concepts) {
      expect(c.domainIds.every((id) => domainById.has(id))).toBe(true);
      expect(c.researcherIds.every((id) => researcherById.has(id))).toBe(true);
    }
    for (const h of history) {
      if (h.conceptId) expect(conceptById.has(h.conceptId)).toBe(true);
      if (h.researcherId) expect(researcherById.has(h.researcherId)).toBe(true);
    }
    for (const r of researchers) expect(r.conceptIds.every((id) => conceptById.has(id))).toBe(true);
  });

  it("keeps provenance on every record", () => {
    expect(concepts.every((c) => c.sourceEntries.every((e) => e.worksheet === "Sheet1" && e.row > 0))).toBe(true);
    expect(history.every((h) => h.provenance[0]?.worksheet === "Map Originators")).toBe(true);
    expect(originators.every((o) => o.provenance[0]?.worksheet === "Concept Originators")).toBe(true);
    expect(profiledResearchers.every((r) => r.provenance.some((p) => p.worksheet === "People"))).toBe(true);
  });

  it("does not merge similarly named people", () => {
    const a = researcherById.get("person-charles-bennett");
    const b = researcherById.get("person-charles-h-bennett");
    expect(a && b).toBeTruthy();
    expect(a?.possibleSameAs).toContain("person-charles-h-bennett");
    expect(a?.kind).toBe("profile");
    expect(b?.kind).toBe("map-figure");
  });

  it("only renders http(s) references and marks people links as search links", () => {
    for (const owner of [...concepts, ...researchers]) for (const ref of owner.references) expect(ref.url).toMatch(/^https?:\/\//);
    expect(researchers.every((r) => r.references.every((ref) => ref.kind === "wikipedia-search"))).toBe(true);
  });

  it("preserves the map row that names no person", () => {
    const orphan = history.filter((h) => h.originatorName === null);
    expect(orphan.length).toBe(1);
    expect(orphan[0]?.researcherId).toBeNull();
  });

  it("derives related concepts and domains only from shared workbook structure", () => {
    const chaos = getConcept("chaos-theory")!;
    for (const { shared } of conceptsSharingResearchers(chaos)) expect(shared.every((r) => chaos.researcherIds.includes(r.id))).toBe(true);
    const first = domains[0]!;
    for (const { domain, shared } of relatedDomains(first)) expect(shared.every((c) => c.domainIds.includes(domain.id) && c.domainIds.includes(first.id))).toBe(true);
  });

  it("exposes headline statistics computed from the data", () => {
    expect(stats.distinctConcepts).toBe(concepts.length);
    expect(stats.researcherProfiles + stats.mapOnlyFigures).toBe(researchers.length);
  });
});

describe("editorial content", () => {
  it("learning paths reference only concepts that exist", () => {
    expect(learningPaths.length).toBe(11);
    for (const path of learningPaths) {
      for (const stage of STAGES) {
        const names = path.stages[stage.key];
        expect(names.length).toBeGreaterThan(0);
        expect(conceptsByNames(names).map((c) => c.name), `${path.title} / ${stage.label}`).toEqual(names);
      }
      expect(path.simulationSlugs.every((slug) => simulations.some((s) => s.slug === slug))).toBe(true);
    }
  });

  it("simulations reference only concepts that exist, and planned ones are not listed as implemented", () => {
    expect(simulations.length).toBe(5);
    for (const sim of simulations) expect(conceptsByNames(sim.relatedConceptNames).length, sim.title).toBe(sim.relatedConceptNames.length);
    expect(plannedSimulations.length).toBe(15);
    expect(plannedSimulations.every((p) => p.status === "planned")).toBe(true);
  });

  it("featured concepts silently skip names that are not in the workbook", () => {
    const found = conceptsByNames(FEATURED_CONCEPT_NAMES).map((c) => c.name);
    expect(found).toContain("Emergence");
    expect(found).not.toContain("Network Science");
    expect(found.length).toBe(9);
  });

  it("resources use https links in six categories", () => {
    expect(resourceCategories.length).toBe(6);
    const urls = resourceCategories.flatMap((c) => c.resources.map((r) => r.url));
    expect(urls.every((u) => u.startsWith("https://"))).toBe(true);
    expect(new Set(urls).size).toBe(urls.length);
  });
});

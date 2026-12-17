import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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
    const wb = <T extends { source: string }>(list: T[]) => list.filter((x) => x.source === "workbook");
    expect(wb(concepts).every((c) => c.sourceEntries.every((e) => e.worksheet === "Sheet1" && e.row > 0))).toBe(true);
    expect(wb(history).every((h) => h.provenance[0]?.worksheet === "Map Originators")).toBe(true);
    expect(wb(originators).every((o) => o.provenance[0]?.worksheet === "Concept Originators")).toBe(true);
    expect(researchers.filter((r) => r.profileSource === "workbook").every((r) => r.provenance.some((p) => p.worksheet === "People"))).toBe(true);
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

describe("supplement", () => {
  const SUPPLEMENT = "data/supplement";

  it("leaves every workbook record in place", () => {
    expect(concepts.filter((c) => c.source === "workbook").length).toBe(metadata.workbookCounts.distinctConcepts);
    expect(domains.filter((d) => d.source === "workbook").length).toBe(metadata.workbookCounts.domains);
    expect(history.filter((h) => h.source === "workbook").length).toBe(metadata.workbookCounts.historicalContributions);
    expect(originators.filter((o) => o.source === "workbook").length).toBe(metadata.workbookCounts.originatorRecords);
    expect(researchers.filter((r) => r.profileSource === "workbook").length).toBe(metadata.workbookCounts.researcherProfiles);
    // Workbook concepts keep their order ahead of every supplement concept.
    const firstSupplement = concepts.findIndex((c) => c.source === "supplement");
    expect(concepts.slice(firstSupplement).every((c) => c.source === "supplement")).toBe(true);
    expect(domains.slice(0, metadata.workbookCounts.domains).every((d) => d.source === "workbook")).toBe(true);
  });

  it("adds records and counts them from the data", () => {
    expect(stats.supplement.concepts).toBe(metadata.supplement.counts.concepts);
    expect(stats.supplement.researcherProfiles).toBe(metadata.supplement.counts.researcherProfiles);
    expect(stats.supplement.historicalContributions).toBe(metadata.supplement.counts.historicalContributions);
    expect(stats.supplement.concepts).toBeGreaterThan(0);
    expect(stats.workbook.concepts + stats.supplement.concepts).toBe(concepts.length);
    expect(metadata.supplement.counts.skippedRows).toBe(0);
  });

  it("marks every supplement record with supplement provenance and never a workbook row", () => {
    for (const c of concepts.filter((x) => x.source === "supplement")) {
      expect(c.sourceEntries.every((e) => e.workbook === SUPPLEMENT && e.worksheet === "concepts.csv")).toBe(true);
      expect(c.references.every((r) => r.source === "supplement" && !r.generatedByFormula)).toBe(true);
    }
    for (const h of history.filter((x) => x.source === "supplement")) expect(h.provenance[0]?.workbook).toBe(SUPPLEMENT);
    for (const o of originators.filter((x) => x.source === "supplement")) expect(o.provenance[0]?.workbook).toBe(SUPPLEMENT);
    for (const r of researchers.filter((x) => x.source === "supplement")) expect(r.provenance.every((p) => p.workbook === SUPPLEMENT)).toBe(true);
    for (const c of concepts.filter((x) => x.source === "workbook")) expect(c.sourceEntries.every((e) => e.workbook !== SUPPLEMENT)).toBe(true);
  });

  it("gives workbook map figures a supplement profile only on an identical name, keeping their map rows", () => {
    const poincare = researcherById.get("person-henri-poincare")!;
    expect(poincare.source).toBe("workbook");
    expect(poincare.profileSource).toBe("supplement");
    expect(poincare.kind).toBe("profile");
    expect(poincare.provenance.some((p) => p.worksheet === "Map Originators")).toBe(true);
    expect(poincare.provenance.some((p) => p.workbook === SUPPLEMENT)).toBe(true);
    // A workbook People profile is never overwritten.
    const cowan = researcherById.get("person-george-cowan")!;
    expect(cowan.profileSource).toBe("workbook");
    expect(cowan.contribution).toBe("Founded the Santa Fe Institute in 1984");
  });

  it("links supplement history rows to existing concepts and profiled people only", () => {
    for (const h of history.filter((x) => x.source === "supplement")) {
      if (h.matchingConceptName) expect(h.conceptId, h.matchingConceptName).not.toBeNull();
      expect(h.researcherId && researcherById.get(h.researcherId)?.kind, h.originatorName ?? "").toBe("profile");
    }
    const linkStatuses = new Set(researchers.flatMap((r) => r.conceptLinks.filter((l) => l.method === "supplement-history-row").map((l) => l.status)));
    expect([...linkStatuses]).toEqual(["supplement"]);
  });

  it("drops no supplement Wikipedia link that was checked as missing", () => {
    const bad = concepts.filter((c) => c.source === "supplement").flatMap((c) => c.references).filter((r) => r.status === "missing" || r.status === "disambiguation");
    expect(bad.map((r) => r.url)).toEqual([]);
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

  it("every simulation is linked from at least one learning path", () => {
    const linked = new Set(learningPaths.flatMap((p) => p.simulationSlugs));
    expect(simulations.filter((s) => !linked.has(s.slug)).map((s) => s.slug)).toEqual([]);
  });

  it("simulations reference only concepts that exist, every registry entry has a component, and none remain planned", () => {
    expect(simulations.length).toBe(20);
    expect(new Set(simulations.map((s) => s.slug)).size).toBe(simulations.length);
    for (const sim of simulations) {
      expect(conceptsByNames(sim.relatedConceptNames).length, sim.title).toBe(sim.relatedConceptNames.length);
      expect(sim.assumptions.length * sim.parameters.length * sim.limitations.length * sim.explanation.length, sim.title).toBeGreaterThan(0);
    }
    const host = readFileSync(resolve(__dirname, "../../src/components/simulations/simulation-host.tsx"), "utf8");
    const hostSlugs = [...host.matchAll(/^\s+"?([a-z-]+)"?: dynamic\(/gm)].map((m) => m[1]);
    expect(hostSlugs.sort()).toEqual(simulations.map((s) => s.slug).sort());
    expect(plannedSimulations).toEqual([]);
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

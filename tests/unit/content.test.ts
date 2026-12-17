import { describe, expect, it } from "vitest";
import { conceptById, content, researcherById } from "@/lib/data";
import { DIAGRAM_KEYS } from "@/lib/data/schemas";
import { diagramKeys } from "@/components/concepts/canonical-diagrams";
import { leadExcerpt, safeExternalUrl } from "@/lib/utils";

const rows = Object.values(content.concepts);

describe("concept content (data/supplement/concept_content.csv, concept_sources.csv)", () => {
  it("only describes concepts that exist, with supplement provenance from the file that grounds it", () => {
    for (const row of rows) {
      expect(conceptById.get(row.conceptId), row.conceptId).toBeDefined();
      expect(row.provenance.workbook).toBe("data/supplement");
      expect(row.provenance.worksheet).toBe(row.wikipedia ? "concept_content.csv" : "concept_sources.csv");
    }
  });

  it("grounds every summary in exactly one source", () => {
    for (const row of rows) {
      expect(row.wikipedia === null, row.conceptId).not.toBe(row.source === null);
      expect(row.summary.length).toBeGreaterThanOrEqual(80);
    }
  });

  it("grounds Wikipedia summaries in a resolving English Wikipedia article", () => {
    for (const row of rows) {
      if (!row.wikipedia) continue;
      expect(safeExternalUrl(row.wikipedia.url), row.conceptId).toMatch(/^https:\/\/en\.wikipedia\.org\/wiki\//);
      expect(row.wikipedia.extract.length, `${row.conceptId} has an empty article lead`).toBeGreaterThan(80);
    }
  });

  it("cites other sources by DOI, arXiv or SEP link with metadata only and no link correction", () => {
    const sourced = rows.filter((r) => r.source);
    expect(sourced.length).toBeGreaterThan(0);
    for (const row of sourced) {
      const src = row.source!;
      expect(safeExternalUrl(src.url), row.conceptId).toMatch(/^https:\/\/(doi\.org|arxiv\.org\/abs|plato\.stanford\.edu\/entries)\//);
      if (src.kind === "sep") expect(src.url).toBe(`https://plato.stanford.edu/entries/${src.id}/`);
      else expect(src.id).toMatch(/^(doi|arxiv):/);
      expect(src.title.length).toBeGreaterThan(0);
      expect(row.linkCorrection).toBeNull();
      expect(Object.keys(src)).not.toContain("abstract");
    }
  });

  it("keeps the recorded link visible whenever it corrects it", () => {
    for (const row of rows) {
      if (!row.linkCorrection) continue;
      const concept = conceptById.get(row.conceptId)!;
      if (row.linkCorrection.originalUrl) expect(concept.references.map((r) => r.url)).toContain(row.linkCorrection.originalUrl);
      expect(row.linkCorrection.correctedUrl).toBe(row.wikipedia?.url);
    }
  });

  it("adds an originator note only where the source data has none", () => {
    for (const row of rows) {
      if (row.originatorNote) expect(conceptById.get(row.conceptId)!.originatorRecordIds).toHaveLength(0);
    }
  });

  it("links every credited person to a person article and, where present, to their researcher page", () => {
    for (const row of rows) {
      for (const name of row.people) {
        const person = content.people[name];
        expect(person, name).toBeDefined();
        expect(person!.wikipedia, `${name} has no verified Wikipedia article`).not.toBeNull();
        if (person!.researcherId) expect(researcherById.get(person!.researcherId)?.name).toBe(name);
      }
    }
  });

  it("marks display equations dropped from a cached lead instead of leaving a dangling sentence", () => {
    const logistic = rows.find((r) => r.wikipedia?.title === "Logistic map");
    expect(logistic?.wikipedia?.extract).toContain("difference equation [equation omitted — see the article]");
  });

  it("draws every diagram key the data can name", () => {
    expect([...diagramKeys].sort()).toEqual([...DIAGRAM_KEYS].sort());
    for (const row of rows) if (row.diagram) expect(diagramKeys).toContain(row.diagram);
  });
});

describe("leadExcerpt", () => {
  it("keeps whole paragraphs up to the limit", () => {
    expect(leadExcerpt("One.\nTwo two.\nThree three three.", 12)).toEqual(["One.", "Two two."]);
  });
  it("cuts a single long paragraph at a sentence boundary", () => {
    expect(leadExcerpt("First sentence here. Second sentence here. Third.", 25)).toEqual(["First sentence here."]);
  });
  it("returns nothing for empty text", () => {
    expect(leadExcerpt("")).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { buildSearchIndex } from "@/lib/search/build-index";
import { createSearch, groupHits, highlightParts, runSearch } from "@/lib/search/engine";

const docs = buildSearchIndex();
const fuse = createSearch(docs);

describe("search index", () => {
  it("covers every searchable entity type", () => {
    const types = new Set(docs.map((d) => d.type));
    expect([...types].sort()).toEqual(["concept", "domain", "history", "learning", "originator", "researcher", "simulation"]);
    expect(new Set(docs.map((d) => d.id)).size).toBe(docs.length);
    expect(docs.every((d) => d.href.startsWith("/"))).toBe(true);
  });
});

describe("runSearch", () => {
  it("returns nothing for queries shorter than two characters", () => {
    expect(runSearch(fuse, "")).toEqual([]);
    expect(runSearch(fuse, "a")).toEqual([]);
  });

  it("finds exact, partial and case-insensitive matches", () => {
    expect(runSearch(fuse, "Emergence")[0]?.doc.title).toMatch(/Emergence/);
    expect(runSearch(fuse, "EMERGENCE").some((h) => h.doc.id === "concept-emergence")).toBe(true);
    expect(runSearch(fuse, "autopoi").some((h) => h.doc.title === "Autopoiesis")).toBe(true);
  });

  it("tolerates typos", () => {
    expect(runSearch(fuse, "cybernetcs").some((h) => h.doc.title === "Cybernetics")).toBe(true);
    expect(runSearch(fuse, "Mandelbrott").some((h) => h.doc.title === "Benoit Mandelbrot")).toBe(true);
  });

  it("filters by type and respects the limit", () => {
    const hits = runSearch(fuse, "network", ["researcher", "domain"], 5);
    expect(hits.length).toBeLessThanOrEqual(5);
    expect(hits.every((h) => h.doc.type === "researcher" || h.doc.type === "domain")).toBe(true);
  });

  it("searches historical contributions, originator records, simulations and learning paths", () => {
    expect(runSearch(fuse, "Butterfly Effect", ["history"]).length).toBeGreaterThan(0);
    expect(runSearch(fuse, "Lyapunov", ["originator"]).length).toBeGreaterThan(0);
    expect(runSearch(fuse, "Lorenz attractor", ["simulation"])[0]?.doc.href).toBe("/simulations/lorenz-attractor");
    expect(runSearch(fuse, "Systems Thinking", ["learning"])[0]?.doc.href).toBe("/learning/systems-thinking");
  });

  it("groups hits in canonical type order", () => {
    const groups = groupHits(runSearch(fuse, "chaos"));
    expect(groups[0]?.type).toBe("concept");
    expect(groups.every((g) => g.hits.every((h) => h.doc.type === g.type))).toBe(true);
  });
});

describe("highlightParts", () => {
  it("splits text around matched ranges and reassembles to the original", () => {
    const parts = highlightParts("Chaos Theory", [[0, 4]]);
    expect(parts).toEqual([{ text: "Chaos", match: true }, { text: " Theory", match: false }]);
    expect(parts.map((p) => p.text).join("")).toBe("Chaos Theory");
  });

  it("merges overlapping ranges and drops single-character noise", () => {
    expect(highlightParts("abcdef", [[0, 2], [2, 4], [5, 5]])).toEqual([{ text: "abcde", match: true }, { text: "f", match: false }]);
  });

  it("returns the whole text unmatched when there are no ranges", () => {
    expect(highlightParts("plain", [])).toEqual([{ text: "plain", match: false }]);
  });
});

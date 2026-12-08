import { describe, expect, it } from "vitest";
import graphJson from "@data/graph.json";
import { EDGE_TYPES, NODE_TYPES } from "@/lib/data/schemas";
import { buildGraphIndex, degree, expand, neighborhood, NODE_COLORS, searchNodes, type GraphFilters } from "@/lib/graph";
import type { EdgeType, GraphData, NodeType } from "@/types";

const data = graphJson as unknown as GraphData;
const index = buildGraphIndex(data);
const filters = (over: Partial<GraphFilters> = {}): GraphFilters => ({
  nodeTypes: new Set<NodeType>(NODE_TYPES),
  edgeTypes: new Set<EdgeType>(EDGE_TYPES),
  maxNodes: 5000,
  ...over,
});
const SEED = "concept-emergence";

describe("graph index", () => {
  it("indexes every node and edge", () => {
    expect(index.nodes.size).toBe(data.nodes.length);
    expect(index.edges.size).toBe(data.edges.length);
    expect(index.nodes.has(SEED)).toBe(true);
    expect(degree(index, SEED)).toBeGreaterThan(0);
    expect(degree(index, "no-such-node")).toBe(0);
  });

  it("has existing endpoints, provenance and a verification status on every edge", () => {
    for (const edge of data.edges) {
      expect(index.nodes.has(edge.source), edge.id).toBe(true);
      expect(index.nodes.has(edge.target), edge.id).toBe(true);
      expect(edge.provenance.length, edge.id).toBeGreaterThan(0);
      expect(["direct-workbook", "supplement", "inferred"]).toContain(edge.verificationStatus);
      expect(edge.matchingMethod.length).toBeGreaterThan(0);
    }
  });

  it("defines a colour for every node type", () => {
    for (const type of NODE_TYPES) expect(NODE_COLORS[type]).toMatch(/^#[0-9A-F]{6}$/i);
  });
});

describe("neighborhood", () => {
  it("returns only the seeds at depth 0", () => {
    const sub = neighborhood(index, [SEED, "no-such-node"], 0, filters());
    expect([...sub.nodeIds]).toEqual([SEED]);
    expect(sub.edgeIds.size).toBe(0);
    expect(sub.truncated).toBe(false);
  });

  it("contains the concept's domain at depth 1 and grows with depth", () => {
    const one = neighborhood(index, [SEED], 1, filters());
    const domainId = index.nodes.get(SEED)!.domainIds![0]!;
    expect(one.nodeIds.has(domainId)).toBe(true);
    expect(one.nodeIds.size).toBe(new Set((index.adjacency.get(SEED) ?? []).map((e) => (e.source === SEED ? e.target : e.source))).size + 1);
    const two = neighborhood(index, [SEED], 2, filters());
    expect(two.nodeIds.size).toBeGreaterThan(one.nodeIds.size);
    for (const id of two.edgeIds) {
      const edge = index.edges.get(id)!;
      expect(two.nodeIds.has(edge.source) && two.nodeIds.has(edge.target)).toBe(true);
    }
  });

  it("excludes disabled node types but keeps the seed", () => {
    const sub = neighborhood(index, [SEED], 2, filters({ nodeTypes: new Set<NodeType>(["domain"]) }));
    expect(sub.nodeIds.has(SEED)).toBe(true);
    for (const id of sub.nodeIds) if (id !== SEED) expect(index.nodes.get(id)!.type).toBe("domain");
  });

  it("excludes disabled edge types and inferred edges", () => {
    const noBelongs = neighborhood(index, [SEED], 2, filters({ edgeTypes: new Set(EDGE_TYPES.filter((t) => t !== "BELONGS_TO")) }));
    for (const id of noBelongs.edgeIds) expect(index.edges.get(id)!.type).not.toBe("BELONGS_TO");
    expect([...noBelongs.nodeIds].some((id) => index.nodes.get(id)!.type === "domain")).toBe(false);
    const direct = neighborhood(index, [SEED], 2, filters({ includeInferred: false }));
    for (const id of direct.edgeIds) expect(index.edges.get(id)!.verificationStatus).not.toBe("inferred");
  });

  it("flags truncation when the node cap is reached", () => {
    const sub = neighborhood(index, [SEED], 3, filters({ maxNodes: 10 }));
    expect(sub.truncated).toBe(true);
    expect(sub.nodeIds.size).toBeLessThanOrEqual(10);
    expect(neighborhood(index, [SEED], 1, filters()).truncated).toBe(false);
  });

  it("restricts concepts and domains to the selected domain", () => {
    const domainId = "domain-network-science";
    const sub = neighborhood(index, [domainId], 3, filters({ domainId }));
    expect(sub.nodeIds.size).toBeGreaterThan(5);
    for (const id of sub.nodeIds) {
      const node = index.nodes.get(id)!;
      if (node.type === "concept") expect(node.domainIds).toContain(domainId);
      if (node.type === "domain") expect(node.id).toBe(domainId);
    }
  });
});

describe("expand", () => {
  it("adds the neighbours of a node without mutating the input", () => {
    const base = neighborhood(index, [SEED], 0, filters());
    const grown = expand(index, base, SEED, filters());
    expect(base.nodeIds.size).toBe(1);
    expect(grown.nodeIds.size).toBe(neighborhood(index, [SEED], 1, filters()).nodeIds.size);
    expect(grown.edgeIds.size).toBeGreaterThan(0);
    expect(expand(index, base, "no-such-node", filters()).nodeIds.size).toBe(1);
  });
});

describe("searchNodes", () => {
  it("is case-insensitive and ranks exact and prefix matches first", () => {
    const results = searchNodes(index, "emergence", 10);
    expect(results[0]?.label).toBe("Emergence");
    const firstNonPrefix = results.findIndex((n) => !n.label.toLowerCase().startsWith("emergence"));
    const lastPrefix = results.map((n) => n.label.toLowerCase().startsWith("emergence")).lastIndexOf(true);
    if (firstNonPrefix >= 0) expect(lastPrefix).toBeLessThan(firstNonPrefix);
    expect(results.length).toBeLessThanOrEqual(10);
    expect(searchNodes(index, "   ")).toEqual([]);
    expect(searchNodes(index, "EMERGENCE", 5, new Set<NodeType>(["concept"])).every((n) => n.type === "concept")).toBe(true);
  });
});

import type { EdgeType, GraphData, GraphEdge, GraphNode, NodeType } from "@/types";

/**
 * Pure graph helpers for the knowledge-graph explorer. No DOM access: these
 * run in the browser, in unit tests and could run against a Neo4j-backed
 * source later without change.
 */

export const NODE_COLORS: Record<NodeType, string> = {
  concept: "#B8E39B",
  domain: "#89C8CE",
  researcher: "#E8C27A",
  contribution: "#D9A0CF",
  track: "#F0957A",
  originator: "#A9B3E8",
  reference: "#7F959B",
};

export const NODE_TYPE_LABELS: Record<NodeType, string> = {
  concept: "Concept",
  domain: "Scientific domain",
  researcher: "Researcher",
  contribution: "Historical contribution",
  track: "Research track",
  originator: "Originator record",
  reference: "Reference",
};

export const EDGE_TYPE_LABELS: Record<EdgeType, string> = {
  BELONGS_TO: "Belongs to domain",
  CONTRIBUTED_TO: "Contributed to",
  ASSOCIATED_WITH: "Associated with concept",
  HAS_HISTORICAL_CONTRIBUTION: "Has historical contribution",
  HAS_ORIGINATOR_RECORD: "Has originator record",
  HAS_REFERENCE: "Has reference",
  BELONGS_TO_TRACK: "Belongs to track",
};

export const NODE_TYPE_ORDER: NodeType[] = ["concept", "domain", "researcher", "contribution", "track", "originator", "reference"];
export const EDGE_TYPE_ORDER: EdgeType[] = [
  "BELONGS_TO",
  "ASSOCIATED_WITH",
  "CONTRIBUTED_TO",
  "HAS_HISTORICAL_CONTRIBUTION",
  "BELONGS_TO_TRACK",
  "HAS_ORIGINATOR_RECORD",
  "HAS_REFERENCE",
];

export interface GraphIndex {
  nodes: Map<string, GraphNode>;
  edges: Map<string, GraphEdge>;
  /** Undirected adjacency: every edge is listed under both of its endpoints. */
  adjacency: Map<string, GraphEdge[]>;
}

export interface GraphFilters {
  nodeTypes: ReadonlySet<NodeType>;
  edgeTypes: ReadonlySet<EdgeType>;
  /** When set, concept nodes must belong to this domain and no other domain node is shown. */
  domainId?: string | null;
  /** When false, edges with verificationStatus "inferred" are neither traversed nor shown. Default true. */
  includeInferred?: boolean;
  maxNodes: number;
}

export interface Subgraph {
  nodeIds: Set<string>;
  edgeIds: Set<string>;
  /** True when the node cap stopped the traversal before it was complete. */
  truncated: boolean;
}

export function buildGraphIndex(data: GraphData): GraphIndex {
  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, GraphEdge>();
  const adjacency = new Map<string, GraphEdge[]>();
  for (const node of data.nodes) {
    nodes.set(node.id, node);
    adjacency.set(node.id, []);
  }
  for (const edge of data.edges) {
    edges.set(edge.id, edge);
    for (const end of edge.source === edge.target ? [edge.source] : [edge.source, edge.target]) {
      const list = adjacency.get(end);
      if (list) list.push(edge);
      else adjacency.set(end, [edge]);
    }
  }
  return { nodes, edges, adjacency };
}

export function degree(index: GraphIndex, nodeId: string): number {
  return index.adjacency.get(nodeId)?.length ?? 0;
}

export function otherEnd(edge: GraphEdge, nodeId: string): string {
  return edge.source === nodeId ? edge.target : edge.source;
}

function edgeAllowed(edge: GraphEdge, filters: GraphFilters): boolean {
  if (!filters.edgeTypes.has(edge.type)) return false;
  return filters.includeInferred !== false || edge.verificationStatus !== "inferred";
}

function nodeAllowed(node: GraphNode, filters: GraphFilters): boolean {
  if (!filters.nodeTypes.has(node.type)) return false;
  if (filters.domainId) {
    if (node.type === "concept") return node.domainIds?.includes(filters.domainId) ?? false;
    if (node.type === "domain") return node.id === filters.domainId;
  }
  return true;
}

/** All permitted edges whose two endpoints are both in `nodeIds`. */
function inducedEdges(index: GraphIndex, nodeIds: ReadonlySet<string>, filters: GraphFilters): Set<string> {
  const edgeIds = new Set<string>();
  for (const id of nodeIds) {
    for (const edge of index.adjacency.get(id) ?? []) {
      if (nodeIds.has(edge.source) && nodeIds.has(edge.target) && edgeAllowed(edge, filters)) edgeIds.add(edge.id);
    }
  }
  return edgeIds;
}

/** Adds the permitted neighbours of `nodeId` to `nodeIds`; returns false when the cap was hit. */
function addNeighbours(index: GraphIndex, nodeId: string, nodeIds: Set<string>, filters: GraphFilters, added?: string[]): boolean {
  for (const edge of index.adjacency.get(nodeId) ?? []) {
    if (!edgeAllowed(edge, filters)) continue;
    const otherId = otherEnd(edge, nodeId);
    if (nodeIds.has(otherId)) continue;
    const other = index.nodes.get(otherId);
    if (!other || !nodeAllowed(other, filters)) continue;
    if (nodeIds.size >= filters.maxNodes) return false;
    nodeIds.add(otherId);
    added?.push(otherId);
  }
  return true;
}

/**
 * Breadth-first neighbourhood of `seedIds` up to `depth` hops, traversing only
 * edges and nodes permitted by `filters`. Seeds are always included (if they
 * exist), even when their type is filtered out.
 */
export function neighborhood(index: GraphIndex, seedIds: readonly string[], depth: number, filters: GraphFilters): Subgraph {
  const nodeIds = new Set<string>(seedIds.filter((id) => index.nodes.has(id)));
  let frontier = [...nodeIds];
  let truncated = false;
  for (let hop = 0; hop < depth && frontier.length > 0 && !truncated; hop += 1) {
    const next: string[] = [];
    for (const id of frontier) {
      if (!addNeighbours(index, id, nodeIds, filters, next)) {
        truncated = true;
        break;
      }
    }
    frontier = next;
  }
  return { nodeIds, edgeIds: inducedEdges(index, nodeIds, filters), truncated };
}

/** Returns a new subgraph with the permitted one-hop neighbours of `nodeId` added to `current`. */
export function expand(index: GraphIndex, current: Subgraph, nodeId: string, filters: GraphFilters): Subgraph {
  const nodeIds = new Set(current.nodeIds);
  if (!index.nodes.has(nodeId)) return { nodeIds, edgeIds: new Set(current.edgeIds), truncated: current.truncated };
  nodeIds.add(nodeId);
  const complete = addNeighbours(index, nodeId, nodeIds, filters);
  return { nodeIds, edgeIds: inducedEdges(index, nodeIds, filters), truncated: current.truncated || !complete };
}

/** Case-insensitive label search: exact matches, then prefix matches, then substring matches. */
export function searchNodes(index: GraphIndex, query: string, limit = 12, types?: ReadonlySet<NodeType>): GraphNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const ranked: { node: GraphNode; rank: number }[] = [];
  for (const node of index.nodes.values()) {
    if (types && !types.has(node.type)) continue;
    const label = node.label.toLowerCase();
    const at = label.indexOf(q);
    if (at < 0) continue;
    ranked.push({ node, rank: label === q ? 0 : at === 0 ? 1 : 2 });
  }
  return ranked
    .sort((a, b) => a.rank - b.rank || a.node.label.length - b.node.label.length || a.node.label.localeCompare(b.node.label))
    .slice(0, limit)
    .map((r) => r.node);
}

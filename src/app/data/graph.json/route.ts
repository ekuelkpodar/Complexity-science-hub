import graph from "@data/graph.json";

export const dynamic = "force-static";

/** Prerendered to /data/graph.json: the full knowledge graph with provenance on every edge. */
export function GET() {
  return Response.json({ schema: graph.schema, stats: graph.stats, nodes: graph.nodes, edges: graph.edges });
}

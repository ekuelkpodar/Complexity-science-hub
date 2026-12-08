import type { z } from "zod";
import type * as s from "@/lib/data/schemas";

export type SourceProvenance = z.infer<typeof s.provenanceSchema>;
export type Reference = z.infer<typeof s.referenceSchema>;
export type Concept = z.infer<typeof s.conceptSchema>;
export type ConceptSourceEntry = z.infer<typeof s.conceptSourceEntrySchema>;
export type Domain = z.infer<typeof s.domainSchema>;
export type Researcher = z.infer<typeof s.researcherSchema>;
export type HistoricalContribution = z.infer<typeof s.historySchema>;
export type OriginatorRecord = z.infer<typeof s.originatorSchema>;
export type Track = z.infer<typeof s.trackSchema>;
export type Metadata = z.infer<typeof s.metadataSchema>;
export type GraphNode = z.infer<typeof s.graphNodeSchema>;
export type GraphEdge = z.infer<typeof s.graphEdgeSchema>;
export type GraphData = { nodes: GraphNode[]; edges: GraphEdge[] };
export type NodeType = (typeof s.NODE_TYPES)[number];
export type EdgeType = (typeof s.EDGE_TYPES)[number];

export type SearchDocType = "concept" | "domain" | "researcher" | "history" | "originator" | "simulation" | "learning";
export interface SearchDoc {
  id: string;
  type: SearchDocType;
  title: string;
  subtitle: string;
  text: string;
  href: string;
}

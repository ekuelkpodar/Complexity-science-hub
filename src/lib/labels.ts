/** Human-readable labels for the matching methods recorded by the import pipeline. */
export const LINK_METHOD_LABEL: Record<string, string> = {
  "map-match-column": "Linked by a Map Originators row",
  "originator-note-exact-name": "Name appears in the concept's originator note",
  "supplement-history-row": "Linked by a supplement history row",
};

export const LINK_STATUS_LABEL: Record<string, string> = {
  direct: "Direct from workbook",
  supplement: "Stated by the supplement",
  inferred: "Inferred by exact-name match",
};

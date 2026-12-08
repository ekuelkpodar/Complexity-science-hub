import Fuse, { type IFuseOptions, type RangeTuple } from "fuse.js";
import type { SearchDoc, SearchDocType } from "@/types";

export const SEARCH_TYPES: { type: SearchDocType; label: string }[] = [
  { type: "concept", label: "Concepts" },
  { type: "domain", label: "Domains" },
  { type: "researcher", label: "Researchers" },
  { type: "history", label: "Historical contributions" },
  { type: "originator", label: "Originator records" },
  { type: "simulation", label: "Simulations" },
  { type: "learning", label: "Learning paths" },
];

export interface SearchHit {
  doc: SearchDoc;
  score: number;
  titleRanges: RangeTuple[];
  subtitleRanges: RangeTuple[];
}

const OPTIONS: IFuseOptions<SearchDoc> = {
  keys: [
    { name: "title", weight: 3 },
    { name: "subtitle", weight: 1.2 },
    { name: "text", weight: 1 },
  ],
  threshold: 0.32,
  ignoreLocation: true,
  includeMatches: true,
  includeScore: true,
  minMatchCharLength: 2,
};

export function createSearch(docs: readonly SearchDoc[]): Fuse<SearchDoc> {
  return new Fuse(docs, OPTIONS);
}

export function runSearch(fuse: Fuse<SearchDoc>, query: string, types: readonly SearchDocType[] = [], limit = 60): SearchHit[] {
  const q = query.trim();
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];
  for (const result of fuse.search(q)) {
    if (types.length > 0 && !types.includes(result.item.type)) continue;
    const ranges = (key: string) => [...(result.matches?.find((m) => m.key === key)?.indices ?? [])];
    hits.push({ doc: result.item, score: result.score ?? 1, titleRanges: ranges("title"), subtitleRanges: ranges("subtitle") });
    if (hits.length >= limit) break;
  }
  return hits;
}

/** Group hits by type in the canonical type order, keeping relevance order within a group. */
export function groupHits(hits: readonly SearchHit[]): { type: SearchDocType; label: string; hits: SearchHit[] }[] {
  return SEARCH_TYPES.map(({ type, label }) => ({ type, label, hits: hits.filter((h) => h.doc.type === type) })).filter((g) => g.hits.length > 0);
}

/**
 * Split `text` into matched / unmatched parts for highlighting. Fuse can report
 * many tiny fuzzy fragments; only ranges at least `minLength` long are kept and
 * overlapping ranges are merged.
 */
export function highlightParts(text: string, ranges: readonly RangeTuple[], minLength = 2): { text: string; match: boolean }[] {
  const kept = ranges
    .filter(([a, b]) => b - a + 1 >= minLength)
    .sort((x, y) => x[0] - y[0]);
  const merged: [number, number][] = [];
  for (const [a, b] of kept) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  const parts: { text: string; match: boolean }[] = [];
  let cursor = 0;
  for (const [a, b] of merged) {
    if (a > cursor) parts.push({ text: text.slice(cursor, a), match: false });
    parts.push({ text: text.slice(a, b + 1), match: true });
    cursor = b + 1;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts;
}

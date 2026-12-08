import type { RangeTuple } from "fuse.js";
import { highlightParts } from "@/lib/search/engine";

export function Highlight({ text, ranges }: { text: string; ranges: readonly RangeTuple[] }) {
  return (
    <>
      {highlightParts(text, ranges).map((part, i) => (part.match ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>))}
    </>
  );
}

"use client";

import { useMemo, useState } from "react";
import { SearchInput } from "@/components/ui/input";
import { ConceptCard, type ConceptCardData } from "./concept-card";

/** Searchable concept grid used on domain pages. */
export function ConceptCollection({ concepts }: { concepts: ConceptCardData[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? concepts.filter((c) => c.name.toLowerCase().includes(q) || (c.originatorText ?? "").toLowerCase().includes(q)) : concepts;
  }, [concepts, query]);
  return (
    <div>
      <SearchInput label="Search concepts in this domain" placeholder="Filter concepts in this domain…" value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-md" />
      <p className="mt-3 text-sm text-muted" role="status" aria-live="polite">
        {filtered.length} of {concepts.length} concepts, in workbook order
      </p>
      <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((c) => (
          <li key={c.slug}>
            <ConceptCard concept={c} />
          </li>
        ))}
      </ul>
    </div>
  );
}

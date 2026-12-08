"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { ProvenanceList, SourceBadge } from "@/components/ui/provenance";
import { useUrlParams, useUrlText } from "@/lib/use-url-state";
import { paginate } from "@/lib/utils";
import type { SourceProvenance } from "@/types";

export interface OriginatorRow {
  id: string;
  source: "workbook" | "supplement";
  conceptName: string | null;
  conceptSlug: string | null;
  text: string | null;
  attributions: string[];
  people: { slug: string; name: string }[];
  provenance: SourceProvenance[];
}

const PAGE_SIZE = 20;

export function OriginatorExplorer({ records }: { records: OriginatorRow[] }) {
  const { params, setParams } = useUrlParams();
  const [conceptQuery, setConceptQuery] = useUrlText("concept", { page: null, record: null });
  const [personQuery, setPersonQuery] = useUrlText("originator", { page: null, record: null });
  const focused = params.get("record") ?? "";

  const filtered = useMemo(() => {
    const cq = conceptQuery.trim().toLowerCase();
    const pq = personQuery.trim().toLowerCase();
    return records.filter((r) => (!cq || (r.conceptName ?? "").toLowerCase().includes(cq)) && (!pq || (r.text ?? "").toLowerCase().includes(pq)));
  }, [records, conceptQuery, personQuery]);

  // A ?record= link opens the page that contains that record.
  const focusedIndex = focused ? filtered.findIndex((r) => r.id === focused) : -1;
  const page = params.get("page") ? Number(params.get("page")) : focusedIndex >= 0 ? Math.floor(focusedIndex / PAGE_SIZE) + 1 : 1;
  const view = paginate(filtered, page, PAGE_SIZE);

  useEffect(() => {
    if (focused) document.getElementById(focused)?.scrollIntoView({ block: "center" });
  }, [focused, view.page]);

  return (
    <div>
      <div className="grid gap-3 rounded-lg border border-line bg-panel p-4 md:grid-cols-2">
        <div className="flex flex-col gap-1 text-xs text-muted">
          <span className="font-mono uppercase tracking-widest">Concept</span>
          <SearchInput label="Search by concept" placeholder="e.g. Chaos Theory" value={conceptQuery} onChange={(e) => setConceptQuery(e.target.value)} data-testid="originator-concept-search" />
        </div>
        <div className="flex flex-col gap-1 text-xs text-muted">
          <span className="font-mono uppercase tracking-widest">Originator or note text</span>
          <SearchInput label="Search by originator" placeholder="e.g. Poincaré, 1963, coined" value={personQuery} onChange={(e) => setPersonQuery(e.target.value)} data-testid="originator-person-search" />
        </div>
      </div>
      <p className="mt-4 text-sm text-muted" role="status" aria-live="polite" data-testid="originator-count">
        {filtered.length === 0 ? "No originator records match." : `Showing ${view.start + 1}–${view.start + view.items.length} of ${filtered.length} originator records`}
      </p>
      <ul className="mt-4 space-y-3">
        {view.items.map((r) => (
          <li key={r.id}>
            <article id={r.id} className={`scroll-mt-28 rounded-lg border bg-panel p-4 sm:p-5 ${r.id === focused ? "border-accent ring-1 ring-accent" : "border-line"}`} data-testid="originator-card">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold text-ink">
                  {r.conceptSlug ? (
                    <Link href={`/concepts/${r.conceptSlug}`} className="hover:text-accent hover:underline">
                      {r.conceptName}
                    </Link>
                  ) : (
                    r.conceptName
                  )}
                </h2>
                {r.conceptSlug ? null : <Badge variant="warn">No matching concept page</Badge>}
                <SourceBadge source={r.source} />
              </div>
              <ul className="mt-3 space-y-1.5">
                {r.attributions.map((a) => (
                  <li key={a} className="flex gap-2.5 text-[0.95rem] leading-relaxed text-ink">
                    <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                    {a}
                  </li>
                ))}
              </ul>
              {r.attributions.length > 1 ? <p className="mt-2 text-xs text-muted">{r.attributions.length} attributions recorded — the note credits more than one contributor.</p> : null}
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <ProvenanceList items={r.provenance} />
                {r.people.map((p) => (
                  <Link key={p.slug} href={`/researchers/${p.slug}`} className="rounded border border-accent-2/40 px-1.5 py-0.5 font-mono text-[0.68rem] text-accent-2 hover:bg-accent-2/10">
                    {p.name}
                  </Link>
                ))}
              </div>
            </article>
          </li>
        ))}
      </ul>
      <div className="mt-8">
        <Pagination page={view.page} pageCount={view.pageCount} onChange={(p) => setParams({ page: String(p), record: null })} label="Originator record pages" />
      </div>
    </div>
  );
}

"use client";

import { useMemo } from "react";
import { useUrlParams, useUrlText } from "@/lib/use-url-state";
import { cn, paginate } from "@/lib/utils";
import { SearchInput, Select } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { ConceptCard, type ConceptCardData } from "./concept-card";

const PAGE_SIZE = 24;
type Sort = "source" | "az" | "za";
type Origin = "" | "workbook" | "supplement";

export interface AtlasDomain {
  id: string;
  slug: string;
  order: number;
  name: string;
  count: number;
}

export function ConceptAtlas({ concepts, domains, workbook }: { concepts: ConceptCardData[]; domains: AtlasDomain[]; workbook: string }) {
  const { params, setParams } = useUrlParams();
  const [query, setQuery] = useUrlText("q", { page: null });
  const domainSlug = params.get("domain") ?? "";
  const sort = (["source", "az", "za"].includes(params.get("sort") ?? "") ? params.get("sort") : "source") as Sort;
  const origin = (["workbook", "supplement"].includes(params.get("source") ?? "") ? params.get("source") : "") as Origin;
  const page = Number(params.get("page") ?? "1");
  const activeDomain = domains.find((d) => d.slug === domainSlug);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = concepts.filter((c) => {
      if (activeDomain && !c.domains.some((d) => d.id === activeDomain.id)) return false;
      if (origin && c.source !== origin) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || (c.originatorText ?? "").toLowerCase().includes(q) || c.domains.some((d) => d.name.toLowerCase().includes(q));
    });
    if (sort === "az") list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "za") list.sort((a, b) => b.name.localeCompare(a.name));
    else list.sort((a, b) => a.order - b.order);
    return list;
  }, [concepts, query, activeDomain, sort, origin]);

  const view = paginate(filtered, page, PAGE_SIZE);
  const setPage = (p: number) => {
    setParams({ page: p <= 1 ? null : String(p) });
    document.getElementById("atlas-results")?.scrollIntoView({ block: "start" });
  };

  return (
    <div className="grid gap-6 [&>*]:min-w-0 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside aria-label="Scientific domains" className="lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:self-start lg:overflow-y-auto">
        <div className="rounded-lg border border-line bg-panel">
          <p className="eyebrow border-b border-line px-4 py-3">Scientific domains</p>
          {/* Mobile: compact select. Desktop: full list. */}
          <div className="p-3 lg:hidden">
            <Select label="Filter by domain" hideLabel value={domainSlug} onChange={(e) => setParams({ domain: e.target.value || null, page: null })}>
              <option value="">All domains ({concepts.length})</option>
              {domains.map((d) => (
                <option key={d.id} value={d.slug}>
                  {d.order}. {d.name} ({d.count})
                </option>
              ))}
            </Select>
          </div>
          <ul className="hidden p-1.5 lg:block">
            <li>
              <DomainButton active={!activeDomain} label="All concepts" count={concepts.length} onClick={() => setParams({ domain: null, page: null })} />
            </li>
            {domains.map((d) => (
              <li key={d.id}>
                <DomainButton
                  active={activeDomain?.id === d.id}
                  label={d.name}
                  prefix={String(d.order).padStart(2, "0")}
                  count={d.count}
                  onClick={() => setParams({ domain: d.slug, page: null })}
                />
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div id="atlas-results" className="scroll-mt-28">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <SearchInput
            label="Search concepts"
            placeholder="Search concept names, domains and originator notes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1"
            data-testid="atlas-search"
          />
          <Select label="Source" value={origin} onChange={(e) => setParams({ source: e.target.value || null, page: null })} className="sm:w-44" data-testid="atlas-source">
            <option value="">Workbook and supplement</option>
            <option value="workbook">Workbook only</option>
            <option value="supplement">Supplement only</option>
          </Select>
          <Select label="Sort" value={sort} onChange={(e) => setParams({ sort: e.target.value === "source" ? null : e.target.value, page: null })} className="sm:w-52" data-testid="atlas-sort">
            <option value="source">Original source order</option>
            <option value="az">Name A–Z</option>
            <option value="za">Name Z–A</option>
          </Select>
        </div>

        <p className="mt-4 text-sm text-muted" role="status" aria-live="polite" data-testid="atlas-count">
          {filtered.length === 0
            ? "No concepts match."
            : `Showing ${view.start + 1}–${view.start + view.items.length} of ${filtered.length.toLocaleString("en-US")} concepts`}
          {activeDomain ? ` in ${activeDomain.name}` : ""}
          {origin ? ` from the ${origin}` : ""}
          {query.trim() ? ` matching “${query.trim()}”` : ""}
        </p>

        {filtered.length === 0 ? (
          <div className="mt-6 rounded-lg border border-dashed border-line p-8 text-center text-sm text-muted">
            Nothing matches these filters.{" "}
            <button
              type="button"
              className="text-accent underline underline-offset-4"
              onClick={() => {
                setQuery("");
                setParams({ domain: null, source: null, q: null, page: null });
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2" data-testid="atlas-grid">
            {view.items.map((c) => (
              <li key={c.slug}>
                <ConceptCard concept={c} headingLevel="h2" />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-8">
          <Pagination page={view.page} pageCount={view.pageCount} onChange={setPage} label="Concept pages" />
        </div>
        <p className="mt-6 text-center font-mono text-[0.68rem] text-muted">
          Sources: {workbook} · Sheet1 (concepts and domains), Concept Originators (notes), Map Originators (historical contributions) — and the editorial supplement
          (data/supplement), whose records carry a “Supplement” label
        </p>
      </div>
    </div>
  );
}

function DomainButton({ active, label, count, prefix, onClick }: { active: boolean; label: string; count: number; prefix?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex w-full items-baseline gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
        active ? "bg-accent/10 text-accent" : "text-muted hover:bg-bg hover:text-ink",
      )}
    >
      {prefix ? <span className="font-mono text-[0.68rem] opacity-70">{prefix}</span> : null}
      <span className="flex-1 leading-snug">{label}</span>
      <span className="font-mono text-[0.7rem]">{count}</span>
    </button>
  );
}

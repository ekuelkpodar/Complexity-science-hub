"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { groupHits, runSearch, SEARCH_TYPES } from "@/lib/search/engine";
import { useUrlParams, useUrlText } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import type { SearchDocType } from "@/types";
import { SearchInput } from "@/components/ui/input";
import { Highlight } from "./highlight";
import { useSearch } from "./search-context";
import { TypeIcon } from "./type-icon";

/** Full search results page. Query and type filters live in the URL (?q=…&type=concept,researcher). */
export function SearchPage() {
  const { fuse, status, ensureIndex } = useSearch();
  const { params, setParams } = useUrlParams();
  const [query, setQuery] = useUrlText("q");
  const types = useMemo(() => (params.get("type") ?? "").split(",").filter((t): t is SearchDocType => SEARCH_TYPES.some((s) => s.type === t)), [params]);

  useEffect(() => ensureIndex(), [ensureIndex]);

  const hits = useMemo(() => (fuse ? runSearch(fuse, query, types, 200) : []), [fuse, query, types]);
  const groups = useMemo(() => groupHits(hits), [hits]);

  return (
    <div>
      <SearchInput label="Search the atlas" placeholder="Search concepts, domains, researchers, history, originators, simulations, learning paths…" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus className="max-w-3xl" data-testid="search-input" />
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by result type">
        {SEARCH_TYPES.map(({ type, label }) => {
          const on = types.includes(type);
          return (
            <button
              key={type}
              type="button"
              aria-pressed={on}
              onClick={() => setParams({ type: (on ? types.filter((t) => t !== type) : [...types, type]).join(",") || null })}
              className={cn("rounded border px-2 py-1 font-mono text-[0.7rem] transition-colors", on ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-ink")}
            >
              {label}
            </button>
          );
        })}
      </div>

      <p className="mt-5 text-sm text-muted" role="status" aria-live="polite" data-testid="search-count">
        {status === "loading" || status === "idle" ? "Loading search index…" : null}
        {status === "error" ? "The search index could not be loaded." : null}
        {status === "ready" && query.trim().length < 2 ? "Enter at least two characters." : null}
        {status === "ready" && query.trim().length >= 2 ? `${hits.length}${hits.length === 200 ? "+" : ""} results for “${query.trim()}”` : null}
      </p>

      <div className="mt-6 space-y-8">
        {groups.map((group) => (
          <section key={group.type} aria-label={group.label}>
            <h2 className="eyebrow mb-3 border-b border-line pb-2">
              {group.label} <span className="text-muted">({group.hits.length})</span>
            </h2>
            <ul className="grid gap-2 md:grid-cols-2">
              {group.hits.map((hit) => (
                <li key={hit.doc.id}>
                  <Link href={hit.doc.href} className="flex h-full gap-3 rounded-lg border border-line bg-panel p-3.5 transition-colors hover:border-accent/60" data-testid="search-result">
                    <TypeIcon type={hit.doc.type} className="mt-0.5 size-4 shrink-0 text-accent-2" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink">
                        <Highlight text={hit.doc.title} ranges={hit.titleRanges} />
                      </span>
                      {hit.doc.subtitle ? (
                        <span className="mt-0.5 line-clamp-2 block text-sm text-muted">
                          <Highlight text={hit.doc.subtitle} ranges={hit.subtitleRanges} />
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

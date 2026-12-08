"use client";

import { useEffect, useMemo } from "react";
import { SearchInput, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useUrlParams, useUrlText } from "@/lib/use-url-state";
import { cn } from "@/lib/utils";
import { HistoryCard, type HistoryCardData } from "./history-card";

export interface TrackOption {
  slug: string;
  label: string;
  count: number;
}
export interface EraOption {
  label: string;
  sortKey: number | null;
  count: number;
}

/** Timeline of the Map Originators sheet: eras as columns in time order, tracks as rows. */
export function HistoryExplorer({ records, tracks, eras }: { records: HistoryCardData[]; tracks: TrackOption[]; eras: EraOption[] }) {
  const { params, setParams } = useUrlParams();
  const [query, setQuery] = useUrlText("q");
  const track = params.get("track") ?? "";
  const era = params.get("era") ?? "";
  const person = params.get("person") ?? "";
  const focused = params.get("record") ?? "";

  const people = useMemo(() => [...new Set(records.map((r) => r.originatorName).filter((n): n is string => Boolean(n)))].sort((a, b) => a.localeCompare(b)), [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (track && r.trackSlug !== track) return false;
      if (era && r.era !== era) return false;
      if (person && r.originatorName !== person) return false;
      if (!q) return true;
      return [r.contribution, r.originatorName, r.mapConcept, r.concept?.name].some((v) => v?.toLowerCase().includes(q));
    });
  }, [records, query, track, era, person]);

  useEffect(() => {
    if (focused) document.getElementById(focused)?.scrollIntoView({ block: "center" });
  }, [focused]);

  const matrix = useMemo(() => {
    const cell = new Map<string, number>();
    for (const r of filtered) cell.set(`${r.trackSlug}|${r.era}`, (cell.get(`${r.trackSlug}|${r.era}`) ?? 0) + 1);
    return cell;
  }, [filtered]);
  const maxCell = Math.max(1, ...matrix.values());
  const hasFilters = Boolean(track || era || person || query.trim());

  return (
    <div>
      <section aria-labelledby="timeline-title" className="rounded-lg border border-line bg-panel p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="timeline-title" className="eyebrow">
            Timeline · research tracks × map eras
          </h2>
          <p className="text-xs text-muted">Periods are approximate labels from the source map. Select a cell to filter.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-1 text-sm" data-testid="history-timeline">
            <caption className="sr-only">Number of historical contributions per research track and map era</caption>
            <thead>
              <tr>
                <th scope="col" className="w-44 text-left font-mono text-[0.68rem] font-normal uppercase tracking-widest text-muted">
                  Track
                </th>
                {eras.map((e) => (
                  <th key={e.label} scope="col" className="font-mono text-xs font-normal text-muted">
                    <button
                      type="button"
                      aria-pressed={era === e.label}
                      onClick={() => setParams({ era: era === e.label ? null : e.label, record: null })}
                      className={cn("w-full rounded px-1 py-1 hover:text-ink", era === e.label ? "bg-accent/10 text-accent" : "")}
                    >
                      {e.label}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tracks.map((t) => (
                <tr key={t.slug}>
                  <th scope="row" className="text-left text-sm font-normal">
                    <button
                      type="button"
                      aria-pressed={track === t.slug}
                      onClick={() => setParams({ track: track === t.slug ? null : t.slug, record: null })}
                      className={cn("w-full rounded px-2 py-1.5 text-left hover:text-ink", track === t.slug ? "bg-accent-2/10 text-accent-2" : "text-muted")}
                    >
                      {t.label}
                    </button>
                  </th>
                  {eras.map((e) => {
                    const n = matrix.get(`${t.slug}|${e.label}`) ?? 0;
                    const active = track === t.slug && era === e.label;
                    return (
                      <td key={e.label} className="p-0">
                        <button
                          type="button"
                          disabled={n === 0}
                          aria-label={`${t.label}, ${e.label}: ${n} contributions`}
                          aria-pressed={active}
                          onClick={() => setParams(active ? { track: null, era: null, record: null } : { track: t.slug, era: e.label, record: null })}
                          className={cn("flex h-10 w-full items-center justify-center rounded font-mono text-xs", active ? "ring-2 ring-accent" : "", n === 0 ? "text-muted/40" : "text-ink hover:ring-1 hover:ring-accent-2")}
                          style={{ backgroundColor: n === 0 ? "transparent" : `rgba(137, 200, 206, ${0.12 + 0.5 * (n / maxCell)})` }}
                        >
                          {n || "·"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-6 grid gap-3 rounded-lg border border-line bg-panel p-4 md:grid-cols-2 xl:grid-cols-[2fr_1.2fr_1fr_1.4fr_auto]">
        <div className="flex flex-col gap-1 text-xs text-muted">
          <span className="font-mono uppercase tracking-widest">Search</span>
          <SearchInput label="Search historical contributions" placeholder="Contribution, person or concept…" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="history-search" />
        </div>
        <Select label="Research track" value={track} onChange={(e) => setParams({ track: e.target.value || null, record: null })} data-testid="history-track">
          <option value="">All tracks</option>
          {tracks.map((t) => (
            <option key={t.slug} value={t.slug}>
              {t.label} ({t.count})
            </option>
          ))}
        </Select>
        <Select label="Map era (approx.)" value={era} onChange={(e) => setParams({ era: e.target.value || null, record: null })} data-testid="history-era">
          <option value="">All eras</option>
          {eras.map((e) => (
            <option key={e.label} value={e.label}>
              {e.label} ({e.count})
            </option>
          ))}
        </Select>
        <Select label="Researcher" value={person} onChange={(e) => setParams({ person: e.target.value || null, record: null })}>
          <option value="">All people</option>
          {people.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </Select>
        <div className="flex items-end">
          <Button
            disabled={!hasFilters}
            onClick={() => {
              setQuery("");
              setParams({ track: null, era: null, person: null, q: null, record: null });
            }}
          >
            Clear
          </Button>
        </div>
      </div>

      <p className="mt-4 text-sm text-muted" role="status" aria-live="polite" data-testid="history-count">
        {filtered.length} of {records.length} historical contributions
      </p>

      {eras
        .filter((e) => filtered.some((r) => r.era === e.label))
        .map((e) => {
          const group = filtered.filter((r) => r.era === e.label);
          return (
            <section key={e.label} aria-label={`Map era ${e.label}`} className="mt-8">
              <h2 className="sticky top-14 z-10 -mx-1 flex items-baseline gap-3 border-b border-line bg-bg/95 px-1 py-2 text-xl font-semibold backdrop-blur xl:top-[6.2rem]">
                {e.label}
                <span className="font-mono text-xs font-normal text-muted">approximate map period · {group.length} contributions</span>
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {group.map((r) => (
                  <HistoryCard key={r.id} record={r} highlighted={r.id === focused} />
                ))}
              </div>
            </section>
          );
        })}
      {filtered.length === 0 ? <p className="mt-8 rounded-lg border border-dashed border-line p-8 text-center text-sm text-muted">No contributions match these filters.</p> : null}
    </div>
  );
}

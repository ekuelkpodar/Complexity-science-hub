"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { SourceBadge } from "@/components/ui/provenance";
import { SearchInput, Select } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { useUrlParams, useUrlText } from "@/lib/use-url-state";
import { paginate } from "@/lib/utils";

export interface ResearcherRow {
  slug: string;
  name: string;
  kind: "profile" | "map-figure";
  /** Where the profile fields come from; null when the person is only named in history rows. */
  profileSource: "workbook" | "supplement" | null;
  group: string | null;
  field: string | null;
  contribution: string | null;
  conceptCount: number;
  historyCount: number;
}

const PAGE_SIZE = 30;

export function ResearcherDirectory({ researchers, groups, fields }: { researchers: ResearcherRow[]; groups: string[]; fields: string[] }) {
  const { params, setParams } = useUrlParams();
  const [query, setQuery] = useUrlText("q", { page: null });
  const group = params.get("group") ?? "";
  const field = params.get("field") ?? "";
  const kind = params.get("kind") ?? "";
  const sort = params.get("sort") === "za" ? "za" : "az";
  const page = Number(params.get("page") ?? "1");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = researchers.filter((r) => {
      if (group && r.group !== group) return false;
      if (field && r.field !== field) return false;
      if (kind === "profile" && r.profileSource !== "workbook") return false;
      if (kind === "supplement" && r.profileSource !== "supplement") return false;
      if (kind === "map-figure" && r.kind !== "map-figure") return false;
      return !q || r.name.toLowerCase().includes(q);
    });
    list.sort((a, b) => (sort === "az" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)));
    return list;
  }, [researchers, query, group, field, kind, sort]);

  const view = paginate(filtered, page, PAGE_SIZE);
  const update = (key: string, value: string) => setParams({ [key]: value || null, page: null });

  return (
    <div>
      <div className="grid gap-3 rounded-lg border border-line bg-panel p-4 md:grid-cols-2 xl:grid-cols-[2fr_1.4fr_1.2fr_1.2fr_0.9fr]">
        <div className="flex flex-col gap-1 text-xs text-muted">
          <span className="font-mono uppercase tracking-widest">Name</span>
          <SearchInput label="Search by researcher name" placeholder="Search by name…" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="researcher-search" />
        </div>
        <Select label="Research group" value={group} onChange={(e) => update("group", e.target.value)} data-testid="researcher-group">
          <option value="">All groups</option>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </Select>
        <Select label="Scientific field" value={field} onChange={(e) => update("field", e.target.value)}>
          <option value="">All fields</option>
          {fields.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </Select>
        <Select label="Record type" value={kind} onChange={(e) => update("kind", e.target.value)}>
          <option value="">All records</option>
          <option value="profile">Workbook profiles (People sheet)</option>
          <option value="supplement">Supplement profiles</option>
          <option value="map-figure">Named on the map only</option>
        </Select>
        <Select label="Sort" value={sort} onChange={(e) => update("sort", e.target.value === "az" ? "" : e.target.value)}>
          <option value="az">Name A–Z</option>
          <option value="za">Name Z–A</option>
        </Select>
      </div>

      <p className="mt-4 text-sm text-muted" role="status" aria-live="polite" data-testid="researcher-count">
        {filtered.length === 0 ? "No people match these filters." : `Showing ${view.start + 1}–${view.start + view.items.length} of ${filtered.length} people`}
      </p>

      <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {view.items.map((r) => (
          <li key={r.slug}>
            <article className="relative flex h-full flex-col rounded-lg border border-line bg-panel p-4 transition-colors hover:border-accent/50">
              <h2 className="font-sans text-base font-semibold text-ink">
                <Link href={`/researchers/${r.slug}`} className="after:absolute after:inset-0 after:rounded-lg">
                  {r.name}
                </Link>
              </h2>
              <p className="mt-0.5 text-xs text-accent-2">{r.kind === "profile" ? (r.field ?? "") : "Named on the source map"}</p>
              <p className="mt-2 line-clamp-2 flex-1 text-sm text-muted">{r.contribution ?? (r.kind === "map-figure" ? "No profile recorded; see map contributions." : "")}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <SourceBadge source={r.profileSource} label="Supplement profile" />
                {r.group ? <Badge>{r.group}</Badge> : null}
                {r.conceptCount > 0 ? <Badge variant="accent">{r.conceptCount} concepts</Badge> : null}
                {r.historyCount > 0 ? <Badge variant="teal">{r.historyCount} history rows</Badge> : null}
              </div>
            </article>
          </li>
        ))}
      </ul>

      <div className="mt-8">
        <Pagination page={view.page} pageCount={view.pageCount} onChange={(p) => setParams({ page: p <= 1 ? null : String(p) })} label="Researcher pages" />
      </div>
    </div>
  );
}

"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";

export function Pagination({ page, pageCount, onChange, label }: { page: number; pageCount: number; onChange: (page: number) => void; label: string }) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-center gap-1.5">
      <Button size="sm" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
        <ChevronLeft /> Prev
      </Button>
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1.5">
          {i > 0 && p - (pages[i - 1] ?? 0) > 1 ? <span className="px-1 text-muted">…</span> : null}
          <Button size="sm" variant={p === page ? "primary" : "outline"} aria-current={p === page ? "page" : undefined} aria-label={`Page ${p}`} onClick={() => onChange(p)}>
            {p}
          </Button>
        </span>
      ))}
      <Button size="sm" onClick={() => onChange(page + 1)} disabled={page >= pageCount} aria-label="Next page">
        Next <ChevronRight />
      </Button>
    </nav>
  );
}

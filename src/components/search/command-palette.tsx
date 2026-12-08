"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, CornerDownLeft, Search } from "lucide-react";
import { groupHits, runSearch, SEARCH_TYPES } from "@/lib/search/engine";
import type { SearchDocType } from "@/types";
import { cn } from "@/lib/utils";
import { Highlight } from "./highlight";
import { useSearch } from "./search-context";
import { TypeIcon } from "./type-icon";

/** Global search dialog. Opens with Cmd/Ctrl+K or the header search button. */
export function CommandPalette() {
  const { open, setOpen, fuse, status } = useSearch();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [types, setTypes] = useState<SearchDocType[]>([]);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => (fuse ? groupHits(runSearch(fuse, query, types, 40)) : []), [fuse, query, types]);
  const flat = useMemo(() => groups.flatMap((g) => g.hits), [groups]);
  const indexOf = useMemo(() => new Map(flat.map((hit, i) => [hit.doc.id, i])), [flat]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };
  const allResultsHref = `/search?q=${encodeURIComponent(query.trim())}${types.length ? `&type=${types.join(",")}` : ""}`;

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, Math.max(flat.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const hit = flat[active];
      if (hit) go(hit.doc.href);
      else if (query.trim().length >= 2) go(allResultsHref);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-bg/80 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[8vh] z-50 flex max-h-[80vh] w-[min(94vw,680px)] -translate-x-1/2 flex-col overflow-hidden rounded-lg border border-line bg-panel shadow-2xl shadow-black/50"
          onKeyDown={onKeyDown}
        >
          <Dialog.Title className="sr-only">Search Complexity Atlas</Dialog.Title>
          <div className="flex items-center gap-3 border-b border-line px-4">
            <Search aria-hidden className="size-4 text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              placeholder="Search concepts, researchers, history…"
              aria-label="Search query"
              role="combobox"
              aria-expanded={flat.length > 0}
              aria-controls="palette-results"
              aria-activedescendant={flat[active] ? `palette-item-${active}` : undefined}
              className="h-13 flex-1 bg-transparent py-4 text-[0.95rem] text-ink placeholder:text-muted/70 focus:outline-none"
            />
            <kbd className="hidden rounded border border-line px-1.5 py-0.5 font-mono text-[0.65rem] text-muted sm:block">Esc</kbd>
          </div>
          <div className="flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2" role="group" aria-label="Filter by result type">
            {SEARCH_TYPES.map(({ type, label }) => {
              const on = types.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setTypes((t) => (on ? t.filter((x) => x !== type) : [...t, type]));
                    setActive(0);
                  }}
                  className={cn(
                    "shrink-0 rounded border px-2 py-1 font-mono text-[0.68rem] transition-colors",
                    on ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-ink",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div ref={listRef} id="palette-results" role="listbox" aria-label="Search results" className="min-h-24 flex-1 overflow-y-auto p-2">
            {status === "loading" ? <p className="p-4 text-sm text-muted">Loading search index…</p> : null}
            {status === "error" ? <p className="p-4 text-sm text-warn">The search index could not be loaded.</p> : null}
            {status === "ready" && query.trim().length < 2 ? (
              <p className="p-4 text-sm text-muted">Type at least two characters. Search is fuzzy and runs entirely in your browser.</p>
            ) : null}
            {status === "ready" && query.trim().length >= 2 && flat.length === 0 ? <p className="p-4 text-sm text-muted">No results for “{query}”.</p> : null}
            {groups.map((group) => (
              <div key={group.type} role="group" aria-label={group.label} className="mb-2">
                <p className="eyebrow px-2 py-1.5">
                  {group.label} <span className="text-muted">({group.hits.length})</span>
                </p>
                {group.hits.map((hit) => {
                  const i = indexOf.get(hit.doc.id) ?? 0;
                  return (
                    <button
                      key={hit.doc.id}
                      id={`palette-item-${i}`}
                      data-index={i}
                      type="button"
                      role="option"
                      aria-selected={i === active}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(hit.doc.href)}
                      className={cn("flex w-full items-start gap-3 rounded-md px-2 py-2 text-left", i === active ? "bg-bg" : "")}
                    >
                      <TypeIcon type={hit.doc.type} className="mt-0.5 size-4 shrink-0 text-accent-2" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-ink">
                          <Highlight text={hit.doc.title} ranges={hit.titleRanges} />
                        </span>
                        {hit.doc.subtitle ? (
                          <span className="block truncate text-xs text-muted">
                            <Highlight text={hit.doc.subtitle} ranges={hit.subtitleRanges} />
                          </span>
                        ) : null}
                      </span>
                      {i === active ? <CornerDownLeft aria-hidden className="mt-0.5 size-3.5 text-muted" /> : null}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          {query.trim().length >= 2 ? (
            <button type="button" onClick={() => go(allResultsHref)} className="flex items-center justify-between border-t border-line px-4 py-2.5 text-left text-xs text-muted hover:text-ink">
              <span>See all results for “{query.trim()}”</span>
              <ArrowRight aria-hidden className="size-3.5" />
            </button>
          ) : (
            <p className="border-t border-line px-4 py-2.5 font-mono text-[0.65rem] text-muted">↑↓ navigate · ↵ open · esc close</p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

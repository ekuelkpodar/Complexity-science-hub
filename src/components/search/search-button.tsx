"use client";

import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSearch } from "./search-context";

/** Opens the global search dialog. `variant="hero"` renders the large homepage search bar. */
export function SearchButton({ variant = "header", className, placeholder }: { variant?: "header" | "hero" | "icon"; className?: string; placeholder?: string }) {
  const { setOpen, ensureIndex } = useSearch();
  const common = { type: "button" as const, onClick: () => setOpen(true), onMouseEnter: ensureIndex, onFocus: ensureIndex };
  if (variant === "icon") {
    return (
      <button {...common} aria-label="Search" className={cn("inline-flex size-9 items-center justify-center rounded-md border border-line text-muted hover:text-ink", className)}>
        <Search aria-hidden className="size-4" />
      </button>
    );
  }
  return (
    <button
      {...common}
      aria-label="Search the atlas"
      className={cn(
        "flex items-center gap-2.5 rounded-md border border-line bg-bg text-left text-muted transition-colors hover:border-muted/60",
        variant === "hero" ? "h-13 w-full px-4 py-3.5 text-[0.95rem]" : "h-9 w-56 px-3 text-sm",
        className,
      )}
    >
      <Search aria-hidden className="size-4 shrink-0" />
      <span className="flex-1 truncate">{placeholder ?? "Search…"}</span>
      <kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-[0.65rem]">⌘K</kbd>
    </button>
  );
}

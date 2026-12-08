"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type Fuse from "fuse.js";
import { createSearch } from "@/lib/search/engine";
import { withBase } from "@/lib/site";
import type { SearchDoc } from "@/types";

interface SearchContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Loads the index on first call; resolves to a ready Fuse instance. */
  ensureIndex: () => void;
  fuse: Fuse<SearchDoc> | null;
  status: "idle" | "loading" | "ready" | "error";
}

const SearchContext = createContext<SearchContextValue | null>(null);

export function SearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [fuse, setFuse] = useState<Fuse<SearchDoc> | null>(null);
  const [status, setStatus] = useState<SearchContextValue["status"]>("idle");
  const started = useRef(false);

  const ensureIndex = useCallback(() => {
    if (started.current) return;
    started.current = true;
    setStatus("loading");
    fetch(withBase("/data/search-index.json"))
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<SearchDoc[]>;
      })
      .then((docs) => {
        setFuse(createSearch(docs));
        setStatus("ready");
      })
      .catch(() => {
        started.current = false;
        setStatus("error");
      });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) ensureIndex();
  }, [open, ensureIndex]);

  const value = useMemo(() => ({ open, setOpen, ensureIndex, fuse, status }), [open, ensureIndex, fuse, status]);
  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearch(): SearchContextValue {
  const ctx = useContext(SearchContext);
  if (!ctx) throw new Error("useSearch must be used inside SearchProvider");
  return ctx;
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Read and write URL query parameters without a navigation, so filters, sort
 * order and page numbers are shareable and survive reloads.
 */
export function useUrlParams() {
  const params = useSearchParams();
  const pathname = usePathname();

  const setParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      const qs = next.toString();
      window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname],
  );

  return { params, setParams };
}

/** Text input state that is initialised from, and debounced back into, a URL parameter. */
export function useUrlText(key: string, alsoReset: Record<string, string | null> = {}) {
  const { params, setParams } = useUrlParams();
  const [value, setValue] = useState(params.get(key) ?? "");
  const reset = useRef(alsoReset);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = window.setTimeout(() => setParams({ [key]: value.trim() || null, ...reset.current }), 180);
    return () => window.clearTimeout(id);
  }, [value, key, setParams]);

  return [value, setValue] as const;
}

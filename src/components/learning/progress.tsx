"use client";

import { useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const KEY = "complexity-atlas:learning-progress:v1";
const EVENT = "complexity-atlas:progress";
type Progress = Record<string, string[]>;

function read(): Progress {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Progress) : {};
  } catch {
    return {};
  }
}

let cache: { raw: string | null; value: Progress } = { raw: "", value: {} };
function snapshot(): Progress {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw !== cache.raw) cache = { raw, value: read() };
  return cache.value;
}
const EMPTY: Progress = {};
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(EVENT, callback);
  };
}

/** Learning progress kept in this browser's localStorage only; nothing is sent anywhere. */
export function useLearningProgress() {
  const progress = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const write = useCallback((next: Progress) => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable: progress simply is not saved */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  const toggle = useCallback(
    (path: string, conceptSlug: string) => {
      const current = read();
      const done = new Set(current[path] ?? []);
      if (done.has(conceptSlug)) done.delete(conceptSlug);
      else done.add(conceptSlug);
      write({ ...current, [path]: [...done] });
    },
    [write],
  );
  const reset = useCallback(
    (path: string) => {
      const current = read();
      delete current[path];
      write(current);
    },
    [write],
  );
  return { progress, toggle, reset };
}

export function ProgressBar({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <div>
      <div className="flex justify-between font-mono text-[0.68rem] text-muted">
        <span>{label}</span>
        <span data-testid="progress-text">
          {done} / {total}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Progress bar for a path card on the index page. */
export function PathProgress({ path, slugs }: { path: string; slugs: string[] }) {
  const { progress } = useLearningProgress();
  const done = (progress[path] ?? []).filter((s) => slugs.includes(s)).length;
  return <ProgressBar done={done} total={slugs.length} label="Your progress" />;
}

export interface StageData {
  key: string;
  label: string;
  concepts: { slug: string; name: string; domain: string }[];
}

export function PathChecklist({ path, stages }: { path: string; stages: StageData[] }) {
  const { progress, toggle, reset } = useLearningProgress();
  const done = new Set(progress[path] ?? []);
  const all = stages.flatMap((s) => s.concepts.map((c) => c.slug));
  const doneCount = all.filter((s) => done.has(s)).length;

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end gap-4 rounded-lg border border-line bg-panel p-4">
        <div className="min-w-56 flex-1">
          <ProgressBar done={doneCount} total={all.length} label="Concepts marked as studied" />
        </div>
        <Button size="sm" onClick={() => reset(path)} disabled={doneCount === 0}>
          <RotateCcw aria-hidden /> Reset progress
        </Button>
        <p className="w-full text-xs text-muted">Progress is saved in this browser only (local storage). It is not uploaded or shared.</p>
      </div>
      <ol className="space-y-10">
        {stages.map((stage, si) => (
          <li key={stage.key}>
            <h2 className="flex items-baseline gap-3 border-b border-line pb-2 text-xl font-semibold text-ink">
              <span className="font-mono text-xs text-accent-2">Stage {si + 1}</span>
              {stage.label}
            </h2>
            <ol className="mt-4 space-y-2">
              {stage.concepts.map((c, i) => {
                const checked = done.has(c.slug);
                return (
                  <li key={c.slug} className={cn("flex items-center gap-3 rounded-lg border bg-panel p-3", checked ? "border-accent/50" : "border-line")}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={`Mark ${c.name} as studied`}
                      onClick={() => toggle(path, c.slug)}
                      data-testid="progress-toggle"
                      className={cn("flex size-6 shrink-0 items-center justify-center rounded border", checked ? "border-accent bg-accent text-bg" : "border-muted/60 text-transparent hover:border-accent")}
                    >
                      <Check aria-hidden className="size-4" />
                    </button>
                    <span className="font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1">
                      <Link href={`/concepts/${c.slug}`} className="font-medium text-ink hover:text-accent hover:underline">
                        {c.name}
                      </Link>
                      <span className="block truncate text-xs text-muted">{c.domain}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>
    </div>
  );
}

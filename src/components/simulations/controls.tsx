"use client";

import { useId, type ReactNode } from "react";
import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Two-column simulation layout: stage (canvases, charts) and a controls panel. */
export function SimulationFrame({ slug, stage, controls }: { slug: string; stage: ReactNode; controls: ReactNode }) {
  return (
    <div data-testid={`simulation-${slug}`} className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-4">{stage}</div>
      <div className="space-y-4 rounded-lg border border-line bg-panel p-4">{controls}</div>
    </div>
  );
}

export function Panel({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-lg border border-line bg-panel p-3", className)}>
      {title ? <p className="eyebrow mb-2">{title}</p> : null}
      {children}
    </div>
  );
}

export function ControlGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-3 border-t border-line pt-3 first:border-t-0 first:pt-0">
      <legend className="eyebrow float-left mb-2 w-full">{title}</legend>
      <div className="clear-both space-y-3">{children}</div>
    </fieldset>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
}: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
}) {
  const id = useId();
  const text = format ? format(value) : String(value);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <label htmlFor={id} className="text-ink">
          {label}
        </label>
        <output htmlFor={id} className="font-mono text-xs text-accent">
          {text}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-6 w-full cursor-pointer"
      />
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Stat({ label, value, color, testId }: { label: string; value: ReactNode; color?: string; testId?: string }) {
  return (
    <div className="min-w-0 rounded-md border border-line bg-bg px-3 py-2">
      <dt className="flex items-center gap-1.5 font-mono text-[0.65rem] uppercase tracking-widest text-muted">
        {color ? <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: color }} /> : null}
        {label}
      </dt>
      <dd data-testid={testId} className="truncate font-mono text-base text-ink">
        {value}
      </dd>
    </div>
  );
}

export function StatRow({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">{children}</dl>;
}

/** Start/Pause, optional Step, Reset, plus any extra buttons. Carries the shared test ids. */
export function TransportButtons({
  running,
  onToggle,
  onStep,
  onReset,
  resetLabel = "Reset",
  startDisabled,
  children,
}: {
  running: boolean;
  onToggle: () => void;
  onStep?: () => void;
  onReset: () => void;
  resetLabel?: string;
  startDisabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button data-testid="sim-start" variant="primary" size="sm" onClick={onToggle} disabled={startDisabled && !running} aria-pressed={running}>
        {running ? <Pause aria-hidden /> : <Play aria-hidden />}
        {running ? "Pause" : "Start"}
      </Button>
      {onStep ? (
        <Button data-testid="sim-step" size="sm" onClick={onStep} disabled={running}>
          <StepForward aria-hidden /> Step
        </Button>
      ) : null}
      <Button data-testid="sim-reset" size="sm" onClick={onReset}>
        <RotateCcw aria-hidden /> {resetLabel}
      </Button>
      {children}
    </div>
  );
}

/** Screen-reader announcement that changes only when the run state changes, not on every frame. */
export function RunStatus({ running, pausedText }: { running: boolean; pausedText: string }) {
  return (
    <p aria-live="polite" className="sr-only">
      {running ? "Simulation running" : pausedText}
    </p>
  );
}

export const canvasClass = "block w-full touch-none rounded-lg border border-line bg-bg";

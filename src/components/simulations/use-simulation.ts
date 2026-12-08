"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

/** Site palette for canvas drawing. */
export const COLORS = {
  bg: "#101C24",
  panel: "#172832",
  line: "#2C414A",
  ink: "#EDF2ED",
  muted: "#AABFBE",
  accent: "#B8E39B",
  accent2: "#89C8CE",
  warn: "#E8C27A",
  infected: "#F0957A",
} as const;

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia(REDUCED_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => true,
  );
}

/**
 * Running flag for a simulation. With `autoStart`, the simulation runs on mount
 * unless the user prefers reduced motion; an explicit Start/Pause always wins.
 */
export function useRunState(autoStart: boolean): [boolean, (running: boolean) => void] {
  const reduced = usePrefersReducedMotion();
  const [choice, setChoice] = useState<boolean | null>(null);
  return [choice ?? (autoStart && !reduced), setChoice];
}

/** Calls `callback(dtMs)` on every animation frame while `running`; skips frames while the tab is hidden. */
export function useAnimationLoop(callback: (dtMs: number) => void, running: boolean): void {
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  });
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      if (!document.hidden) latest.current(dt);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);
}

export interface CanvasSize {
  width: number;
  height: number;
}

/**
 * Keeps a canvas's backing store matched to its CSS size and devicePixelRatio.
 * Returns the CSS size (0×0 until first measured). `onResize` runs after each change.
 */
export function useCanvasSize(ref: RefObject<HTMLCanvasElement | null>, onResize?: (size: CanvasSize) => void): CanvasSize {
  const [size, setSize] = useState<CanvasSize>({ width: 0, height: 0 });
  const handler = useRef(onResize);
  useEffect(() => {
    handler.current = onResize;
  });
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      const width = Math.round(canvas.clientWidth);
      const height = Math.round(canvas.clientHeight);
      if (width === 0 || height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Assigning width/height clears the canvas, so only do it when the backing size really changes.
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      const next = { width, height };
      setSize((prev) => (prev.width === width && prev.height === height ? prev : next));
      handler.current?.(next);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** 2D context scaled so drawing code can use CSS pixels. */
export function context2d(canvas: HTMLCanvasElement | null): CanvasRenderingContext2D | null {
  if (!canvas || canvas.clientWidth === 0) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const scale = canvas.width / canvas.clientWidth;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  return ctx;
}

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

/**
 * Calls `tick()` at a fixed rate while `running` (at most `maxPerFrame` calls per frame,
 * so a slow device falls behind rather than freezing).
 */
export function useFixedRateLoop(tick: () => void, ratePerSecond: number, running: boolean, maxPerFrame = 4): void {
  const accumulator = useRef(0);
  useAnimationLoop((dt) => {
    accumulator.current += dt;
    const interval = 1000 / ratePerSecond;
    let calls = 0;
    while (accumulator.current >= interval && calls < maxPerFrame) {
      accumulator.current -= interval;
      tick();
      calls++;
    }
    if (calls === maxPerFrame) accumulator.current = 0;
  }, running);
}

/** Random 31-bit seed for user-requested reshuffles. */
export const randomSeed = () => (Math.random() * 2 ** 31) | 0;

export type RGB = readonly [number, number, number];

/** "#RRGGBB" → [r, g, b]. */
export function rgb(hex: string): RGB {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** Linear blend of two colours, t in [0, 1]. */
export function mix(a: RGB, b: RGB, t: number): RGB {
  const u = Math.min(1, Math.max(0, t));
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}

/**
 * Paints a cols × rows cell grid scaled to the whole canvas without smoothing.
 * `fill` writes RGBA bytes (row-major, alpha is preset to 255). `scratch` caches the
 * small off-screen canvas between frames.
 */
export function paintGrid(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  cols: number,
  rows: number,
  scratch: { current: HTMLCanvasElement | null },
  fill: (data: Uint8ClampedArray) => void,
): void {
  let off = scratch.current;
  if (!off || off.width !== cols || off.height !== rows) {
    off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    scratch.current = off;
  }
  const octx = off.getContext("2d");
  if (!octx) return;
  const image = octx.createImageData(cols, rows);
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255;
  fill(image.data);
  octx.putImageData(image, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, size.width, size.height);
}

export function setPixel(data: Uint8ClampedArray, i: number, c: RGB): void {
  data[i * 4] = c[0];
  data[i * 4 + 1] = c[1];
  data[i * 4 + 2] = c[2];
}

/**
 * Mutable simulation state kept outside React (in a ref) plus a render snapshot.
 * `get()` lazily creates the state; `publish()` recomputes the snapshot after a change.
 */
export function useMutableSim<S, V>(create: () => S, snapshot: (sim: S) => V) {
  const ref = useRef<S | null>(null);
  const [view, setView] = useState<V>(() => snapshot(create()));
  const get = (): S => (ref.current ??= create());
  const publish = () => setView(snapshot(get()));
  const replace = (next: S) => {
    ref.current = next;
    setView(snapshot(next));
  };
  return { get, view, publish, replace };
}

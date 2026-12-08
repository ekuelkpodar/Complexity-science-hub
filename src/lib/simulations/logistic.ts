export const BIFURCATION_TRANSIENT = 300;
export const BIFURCATION_PLOTTED = 200;

export function logisticStep(r: number, x: number): number {
  return r * x * (1 - x);
}

/** Orbit x_0 … x_n (length n + 1). */
export function orbit(r: number, x0: number, n: number): Float64Array {
  const out = new Float64Array(n + 1);
  let x = x0;
  out[0] = x;
  for (let i = 1; i <= n; i++) {
    x = logisticStep(r, x);
    out[i] = x;
  }
  return out;
}

export interface BifurcationData {
  rMin: number;
  rMax: number;
  columns: number;
  perColumn: number;
  /** values[c * perColumn + k]: k-th plotted value at column c. */
  values: Float32Array;
}

/** Long-run values for `columns` evenly spaced growth rates: discard `transient` iterations, keep the next `plotted`. */
export function bifurcationData(
  rMin: number,
  rMax: number,
  columns: number,
  transient: number = BIFURCATION_TRANSIENT,
  plotted: number = BIFURCATION_PLOTTED,
  x0 = 0.5,
): BifurcationData {
  const values = new Float32Array(columns * plotted);
  for (let c = 0; c < columns; c++) {
    const r = columns === 1 ? rMin : rMin + ((rMax - rMin) * c) / (columns - 1);
    let x = x0;
    for (let i = 0; i < transient; i++) x = logisticStep(r, x);
    for (let k = 0; k < plotted; k++) {
      x = logisticStep(r, x);
      values[c * plotted + k] = x;
    }
  }
  return { rMin, rMax, columns, perColumn: plotted, values };
}

/**
 * Smallest period p ≤ maxPeriod such that the orbit repeats to within `tolerance`
 * after a long transient, or null when no such period is found.
 */
export function detectPeriod(r: number, x0 = 0.5, transient = 4000, maxPeriod = 64, tolerance = 1e-6): number | null {
  let x = x0;
  for (let i = 0; i < transient; i++) x = logisticStep(r, x);
  const tail = orbit(r, x, maxPeriod * 3);
  for (let p = 1; p <= maxPeriod; p++) {
    let ok = true;
    for (let i = 0; i + p < tail.length; i++) {
      if (Math.abs(tail[i]! - tail[i + p]!) > tolerance) {
        ok = false;
        break;
      }
    }
    if (ok) return p;
  }
  return null;
}

export type LongRunBehaviour = { kind: "fixed-point"; value: number } | { kind: "periodic"; period: number } | { kind: "chaotic-or-high-period" };

export function classifyLongRun(r: number, x0 = 0.5): LongRunBehaviour {
  const period = detectPeriod(r, x0);
  if (period === null) return { kind: "chaotic-or-high-period" };
  if (period === 1) {
    let x = x0;
    for (let i = 0; i < 4000; i++) x = logisticStep(r, x);
    return { kind: "fixed-point", value: x };
  }
  return { kind: "periodic", period };
}

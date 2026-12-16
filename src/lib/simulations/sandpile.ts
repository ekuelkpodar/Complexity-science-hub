import type { Rng } from "./rng";

export const TOPPLE_THRESHOLD = 4;

export interface SandpileState {
  width: number;
  height: number;
  grains: Uint8Array;
  /** Grains that have fallen off the open boundary. */
  lost: number;
  /** Grains dropped so far. */
  added: number;
}

export function createSandpile(width: number, height: number): SandpileState {
  return { width, height, grains: new Uint8Array(width * height), lost: 0, added: 0 };
}

export interface Avalanche {
  /** Number of topplings. */
  size: number;
  /** Number of distinct sites that toppled. */
  area: number;
}

/**
 * Bak–Tang–Wiesenfeld relaxation: any site holding 4 or more grains topples, sending one
 * grain to each of its four neighbours; grains pushed past the edge are lost.
 * Repeats until every site holds fewer than 4. Mutates the state.
 */
export function relax(state: SandpileState, start: number[], toppled?: Uint8Array): Avalanche {
  const { width: w, height: h, grains } = state;
  const stack = start.filter((i) => grains[i]! >= TOPPLE_THRESHOLD);
  const visited = toppled ?? new Uint8Array(w * h);
  let size = 0;
  let area = 0;
  while (stack.length > 0) {
    const i = stack.pop()!;
    if (grains[i]! < TOPPLE_THRESHOLD) continue;
    grains[i] = grains[i]! - TOPPLE_THRESHOLD;
    size++;
    if (!visited[i]) {
      visited[i] = 1;
      area++;
    }
    const x = i % w;
    const y = (i - x) / w;
    const nbrs = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
    for (const j of nbrs) {
      if (j < 0) {
        state.lost++;
        continue;
      }
      grains[j] = grains[j]! + 1;
      if (grains[j]! >= TOPPLE_THRESHOLD) stack.push(j);
    }
    if (grains[i]! >= TOPPLE_THRESHOLD) stack.push(i);
  }
  return { size, area };
}

/** Drops one grain at site i (or a uniformly random site) and relaxes. */
export function dropGrain(state: SandpileState, rng: Rng, site?: number, toppled?: Uint8Array): Avalanche & { site: number } {
  const i = site ?? Math.floor(rng() * state.grains.length);
  state.grains[i] = state.grains[i]! + 1;
  state.added++;
  return { ...relax(state, [i], toppled), site: i };
}

export function totalGrains(state: SandpileState): number {
  let s = 0;
  for (let i = 0; i < state.grains.length; i++) s += state.grains[i]!;
  return s;
}

/** Histogram of avalanche sizes in logarithmic bins [2^k, 2^{k+1}); returns bins with at least one count. */
export function logBinned(sizes: number[]): { from: number; to: number; count: number; density: number }[] {
  const bins = new Map<number, number>();
  for (const s of sizes) if (s > 0) bins.set(Math.floor(Math.log2(s)), (bins.get(Math.floor(Math.log2(s))) ?? 0) + 1);
  return [...bins.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([k, count]) => ({ from: 2 ** k, to: 2 ** (k + 1), count, density: count / 2 ** k / Math.max(sizes.length, 1) }));
}

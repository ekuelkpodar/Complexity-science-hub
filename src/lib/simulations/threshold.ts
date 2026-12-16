import type { Adjacency } from "./contagion";
import { gaussian } from "./kuramoto";
import type { Rng } from "./rng";

/** Thresholds drawn from N(mean, sd²) and clipped to [0, 1]; sd = 0 gives every node the same threshold. */
export function drawThresholds(n: number, mean: number, sd: number, rng: Rng): Float64Array {
  const t = new Float64Array(n);
  for (let i = 0; i < n; i++) t[i] = Math.min(1, Math.max(0, mean + (sd > 0 ? sd * gaussian(rng) : 0)));
  return t;
}

/** `count` distinct random initial adopters. */
export function seedAdopters(n: number, count: number, rng: Rng): Uint8Array {
  const adopted = new Uint8Array(n);
  let placed = 0;
  while (placed < Math.min(count, n)) {
    const i = Math.floor(rng() * n);
    if (!adopted[i]) {
      adopted[i] = 1;
      placed++;
    }
  }
  return adopted;
}

/**
 * One synchronous step of the threshold model (Granovetter; Watts 2002): a non-adopter
 * with at least one adopting neighbour adopts when the share of its neighbours that
 * have adopted is at least its threshold. Adoption is permanent. Returns the new states.
 */
export function stepThreshold(adopted: Uint8Array, adjacency: Adjacency, thresholds: Float64Array): Uint8Array {
  const next = adopted.slice();
  for (let i = 0; i < adopted.length; i++) {
    if (adopted[i]) continue;
    const nbrs = adjacency[i]!;
    if (nbrs.length === 0) continue;
    let k = 0;
    for (const j of nbrs) k += adopted[j]!;
    if (k > 0 && k / nbrs.length >= thresholds[i]!) next[i] = 1;
  }
  return next;
}

export function countAdopters(adopted: Uint8Array): number {
  let c = 0;
  for (let i = 0; i < adopted.length; i++) c += adopted[i]!;
  return c;
}

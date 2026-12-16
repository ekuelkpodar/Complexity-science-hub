import type { Rng } from "./rng";

/**
 * Site percolation on an L × L square lattice built by the Newman–Ziff method:
 * sites are occupied one at a time in a random order and clusters are merged with
 * union–find, so every occupation probability p = occupied / L² is visited in one pass.
 */
export interface PercolationState {
  size: number;
  /** Random permutation of the sites: the occupation order. */
  order: Int32Array;
  occupied: number;
  isOpen: Uint8Array;
  parent: Int32Array;
  clusterSize: Int32Array;
  /** Bit flags per root: 1 = touches top row, 2 = bottom, 4 = left, 8 = right. */
  edges: Uint8Array;
  largest: number;
  /** Occupied count at which a cluster first joined top to bottom (or −1). */
  spanAt: number;
}

export function createPercolation(size: number, rng: Rng): PercolationState {
  const n = size * size;
  const order = new Int32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = order[i]!;
    order[i] = order[j]!;
    order[j] = t;
  }
  return fromOrder(size, order);
}

/** Empty lattice that will be filled in the given order (lets the same sample be rebuilt at a lower p). */
export function fromOrder(size: number, order: Int32Array): PercolationState {
  const n = size * size;
  return {
    size,
    order,
    occupied: 0,
    isOpen: new Uint8Array(n),
    parent: new Int32Array(n).map((_, i) => i),
    clusterSize: new Int32Array(n).fill(1),
    edges: new Uint8Array(n),
    largest: 0,
    spanAt: -1,
  };
}

export function findRoot(state: PercolationState, i: number): number {
  let r = i;
  while (state.parent[r] !== r) r = state.parent[r]!;
  while (state.parent[i] !== r) {
    const next = state.parent[i]!;
    state.parent[i] = r;
    i = next;
  }
  return r;
}

function union(state: PercolationState, a: number, b: number): void {
  let ra = findRoot(state, a);
  let rb = findRoot(state, b);
  if (ra === rb) return;
  if (state.clusterSize[ra]! < state.clusterSize[rb]!) [ra, rb] = [rb, ra];
  state.parent[rb] = ra;
  state.clusterSize[ra] = state.clusterSize[ra]! + state.clusterSize[rb]!;
  state.edges[ra] = state.edges[ra]! | state.edges[rb]!;
}

/** Occupies the next site in the order. Returns false when the lattice is full. */
export function occupyNext(state: PercolationState): boolean {
  const L = state.size;
  if (state.occupied >= L * L) return false;
  const i = state.order[state.occupied++]!;
  state.isOpen[i] = 1;
  const x = i % L;
  const y = (i - x) / L;
  state.edges[i] = (y === 0 ? 1 : 0) | (y === L - 1 ? 2 : 0) | (x === 0 ? 4 : 0) | (x === L - 1 ? 8 : 0);
  if (x > 0 && state.isOpen[i - 1]) union(state, i, i - 1);
  if (x < L - 1 && state.isOpen[i + 1]) union(state, i, i + 1);
  if (y > 0 && state.isOpen[i - L]) union(state, i, i - L);
  if (y < L - 1 && state.isOpen[i + L]) union(state, i, i + L);
  const r = findRoot(state, i);
  state.largest = Math.max(state.largest, state.clusterSize[r]!);
  if (state.spanAt < 0 && (state.edges[r]! & 3) === 3) state.spanAt = state.occupied;
  return true;
}

/** Occupies sites until the occupied fraction reaches p (never removes sites). */
export function occupyTo(state: PercolationState, p: number): void {
  const target = Math.round(Math.min(1, Math.max(0, p)) * state.size * state.size);
  while (state.occupied < target && occupyNext(state)) {
    /* keep going */
  }
}

/** Root of the cluster that spans top to bottom (the largest one if several), or −1. */
export function spanningRoot(state: PercolationState): number {
  let best = -1;
  for (let i = 0; i < state.isOpen.length; i++) {
    if (!state.isOpen[i] || state.parent[i] !== i) continue;
    if ((state.edges[i]! & 3) === 3 && (best < 0 || state.clusterSize[i]! > state.clusterSize[best]!)) best = i;
  }
  return best;
}

/** Site-percolation threshold of the square lattice (numerical estimate, ≈ 0.592746). */
export const SQUARE_SITE_PC = 0.592746;

import type { Rng } from "./rng";

/** Undirected graph as adjacency lists; adjacency[i] lists the neighbours of node i. */
export type Adjacency = number[][];
export type NetworkModel = "erdos-renyi" | "watts-strogatz" | "barabasi-albert";

export const SUSCEPTIBLE = 0;
export const INFECTED = 1;
export const RECOVERED = 2;
/** Rewiring probability used by the small-world generator. */
export const WS_REWIRE_PROBABILITY = 0.1;

function emptyGraph(n: number): Set<number>[] {
  return Array.from({ length: n }, () => new Set<number>());
}

function link(sets: Set<number>[], a: number, b: number): void {
  if (a === b) return;
  sets[a]!.add(b);
  sets[b]!.add(a);
}

function toAdjacency(sets: Set<number>[]): Adjacency {
  return sets.map((s) => [...s].sort((a, b) => a - b));
}

/** G(n, p) with p chosen so the expected degree is `meanDegree`. */
export function erdosRenyi(n: number, meanDegree: number, rng: Rng): Adjacency {
  const sets = emptyGraph(n);
  const p = n > 1 ? Math.min(1, meanDegree / (n - 1)) : 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rng() < p) link(sets, i, j);
  return toAdjacency(sets);
}

/** Ring lattice with k nearest neighbours (k rounded to an even number), each lattice edge rewired with probability `rewire`. */
export function wattsStrogatz(n: number, meanDegree: number, rng: Rng, rewire: number = WS_REWIRE_PROBABILITY): Adjacency {
  const sets = emptyGraph(n);
  const half = Math.max(1, Math.min(Math.floor((n - 1) / 2), Math.round(meanDegree / 2)));
  for (let i = 0; i < n; i++) for (let d = 1; d <= half; d++) link(sets, i, (i + d) % n);
  for (let d = 1; d <= half; d++) {
    for (let i = 0; i < n; i++) {
      const j = (i + d) % n;
      if (rng() >= rewire || !sets[i]!.has(j) || sets[i]!.size >= n - 1) continue;
      let target = Math.floor(rng() * n);
      let guard = 0;
      while ((target === i || sets[i]!.has(target)) && guard++ < 4 * n) target = Math.floor(rng() * n);
      if (target === i || sets[i]!.has(target)) continue;
      sets[i]!.delete(j);
      sets[j]!.delete(i);
      link(sets, i, target);
    }
  }
  return toAdjacency(sets);
}

/** Growth with preferential attachment: each new node attaches to m = round(meanDegree / 2) distinct existing nodes. */
export function barabasiAlbert(n: number, meanDegree: number, rng: Rng): Adjacency {
  const sets = emptyGraph(n);
  const m = Math.max(1, Math.min(n - 1, Math.round(meanDegree / 2)));
  const core = Math.min(n, m + 1);
  const stubs: number[] = [];
  for (let i = 0; i < core; i++) {
    for (let j = i + 1; j < core; j++) {
      link(sets, i, j);
      stubs.push(i, j);
    }
  }
  for (let v = core; v < n; v++) {
    const targets = new Set<number>();
    let guard = 0;
    while (targets.size < m && guard++ < 50 * m) {
      const pickFrom = stubs.length > 0 ? stubs[Math.floor(rng() * stubs.length)]! : Math.floor(rng() * v);
      targets.add(pickFrom);
    }
    for (const t of targets) {
      link(sets, v, t);
      stubs.push(v, t);
    }
  }
  return toAdjacency(sets);
}

export function generateNetwork(model: NetworkModel, n: number, meanDegree: number, rng: Rng): Adjacency {
  if (model === "watts-strogatz") return wattsStrogatz(n, meanDegree, rng);
  if (model === "barabasi-albert") return barabasiAlbert(n, meanDegree, rng);
  return erdosRenyi(n, meanDegree, rng);
}

export function edgeList(adjacency: Adjacency): [number, number][] {
  const edges: [number, number][] = [];
  adjacency.forEach((nbrs, i) => nbrs.forEach((j) => j > i && edges.push([i, j])));
  return edges;
}

export function meanDegreeOf(adjacency: Adjacency): number {
  return adjacency.length === 0 ? 0 : adjacency.reduce((s, nbrs) => s + nbrs.length, 0) / adjacency.length;
}

export interface Layout {
  x: Float32Array;
  y: Float32Array;
}

/** Fruchterman–Reingold layout with a fixed iteration count; coordinates are normalised to [0, 1]. */
export function layoutNetwork(adjacency: Adjacency, rng: Rng, iterations = 120): Layout {
  const n = adjacency.length;
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / Math.max(n, 1);
    x[i] = 0.5 + 0.4 * Math.cos(angle) + (rng() - 0.5) * 0.02;
    y[i] = 0.5 + 0.4 * Math.sin(angle) + (rng() - 0.5) * 0.02;
  }
  if (n < 2) return { x, y };
  const k = Math.sqrt(1 / n);
  const dx = new Float32Array(n);
  const dy = new Float32Array(n);
  const edges = edgeList(adjacency);
  for (let it = 0; it < iterations; it++) {
    dx.fill(0);
    dy.fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const ddx = x[i]! - x[j]!;
        const ddy = y[i]! - y[j]!;
        const d2 = Math.max(ddx * ddx + ddy * ddy, 1e-6);
        const f = (k * k) / d2;
        dx[i] = dx[i]! + ddx * f;
        dy[i] = dy[i]! + ddy * f;
        dx[j] = dx[j]! - ddx * f;
        dy[j] = dy[j]! - ddy * f;
      }
    }
    for (const [a, b] of edges) {
      const ddx = x[a]! - x[b]!;
      const ddy = y[a]! - y[b]!;
      const d = Math.max(Math.hypot(ddx, ddy), 1e-3);
      const f = d / k;
      dx[a] = dx[a]! - ddx * f;
      dy[a] = dy[a]! - ddy * f;
      dx[b] = dx[b]! + ddx * f;
      dy[b] = dy[b]! + ddy * f;
    }
    const temperature = 0.1 * (1 - it / iterations) + 0.002;
    for (let i = 0; i < n; i++) {
      // Weak pull to the centre keeps disconnected components in view.
      const gx = dx[i]! - (x[i]! - 0.5) * 0.6;
      const gy = dy[i]! - (y[i]! - 0.5) * 0.6;
      const len = Math.max(Math.hypot(gx, gy), 1e-6);
      const move = Math.min(len, temperature);
      x[i] = x[i]! + (gx / len) * move;
      y[i] = y[i]! + (gy / len) * move;
    }
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, x[i]!);
    maxX = Math.max(maxX, x[i]!);
    minY = Math.min(minY, y[i]!);
    maxY = Math.max(maxY, y[i]!);
  }
  const sx = Math.max(maxX - minX, 1e-6);
  const sy = Math.max(maxY - minY, 1e-6);
  for (let i = 0; i < n; i++) {
    x[i] = (x[i]! - minX) / sx;
    y[i] = (y[i]! - minY) / sy;
  }
  return { x, y };
}

/** All-susceptible population with `count` distinct randomly chosen infected nodes. */
export function seedInfections(n: number, count: number, rng: Rng): Uint8Array {
  const states = new Uint8Array(n);
  const target = Math.min(count, n);
  let placed = 0;
  while (placed < target) {
    const i = Math.floor(rng() * n);
    if (states[i] === SUSCEPTIBLE) {
      states[i] = INFECTED;
      placed++;
    }
  }
  return states;
}

/**
 * One synchronous SIR step computed from the previous states: a susceptible node
 * with k infected neighbours is infected with probability 1 − (1 − β)^k, and
 * every node that was infected recovers with probability γ.
 */
export function stepSIR(states: Uint8Array, adjacency: Adjacency, beta: number, gamma: number, rng: Rng): Uint8Array {
  const next = states.slice();
  for (let i = 0; i < states.length; i++) {
    const s = states[i];
    if (s === SUSCEPTIBLE) {
      let k = 0;
      for (const j of adjacency[i] ?? []) if (states[j] === INFECTED) k++;
      if (k > 0 && rng() < 1 - Math.pow(1 - beta, k)) next[i] = INFECTED;
    } else if (s === INFECTED) {
      if (rng() < gamma) next[i] = RECOVERED;
    }
  }
  return next;
}

export function countSIR(states: Uint8Array): { susceptible: number; infected: number; recovered: number } {
  let susceptible = 0;
  let infected = 0;
  let recovered = 0;
  for (let i = 0; i < states.length; i++) {
    if (states[i] === SUSCEPTIBLE) susceptible++;
    else if (states[i] === INFECTED) infected++;
    else recovered++;
  }
  return { susceptible, infected, recovered };
}

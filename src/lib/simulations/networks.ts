import type { Adjacency } from "./contagion";
import type { Rng } from "./rng";

/** Mutable undirected graph as neighbour sets. */
export type Graph = Set<number>[];

export function toSets(adjacency: Adjacency): Graph {
  return adjacency.map((nbrs) => new Set(nbrs));
}

export function fromSets(graph: Graph): Adjacency {
  return graph.map((s) => [...s].sort((a, b) => a - b));
}

export function edgeCount(graph: Graph | Adjacency): number {
  let s = 0;
  for (const nbrs of graph) s += nbrs instanceof Set ? nbrs.size : nbrs.length;
  return s / 2;
}

/** Mean local clustering coefficient; nodes of degree < 2 count as 0 (Watts–Strogatz convention). */
export function averageClustering(graph: Graph): number {
  const n = graph.length;
  if (n === 0) return 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const nbrs = [...graph[i]!];
    const k = nbrs.length;
    if (k < 2) continue;
    let links = 0;
    for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) if (graph[nbrs[a]!]!.has(nbrs[b]!)) links++;
    total += (2 * links) / (k * (k - 1));
  }
  return total / n;
}

/** Breadth-first distances from `source`; −1 for unreachable nodes. */
export function bfsDistances(graph: Graph, source: number): Int32Array {
  const dist = new Int32Array(graph.length).fill(-1);
  const queue = new Int32Array(graph.length);
  let head = 0;
  let tail = 0;
  dist[source] = 0;
  queue[tail++] = source;
  while (head < tail) {
    const v = queue[head++]!;
    for (const w of graph[v]!) {
      if (dist[w] === -1) {
        dist[w] = dist[v]! + 1;
        queue[tail++] = w;
      }
    }
  }
  return dist;
}

/** Mean shortest-path length over all connected ordered pairs, and the share of pairs that are connected. */
export function averagePathLength(graph: Graph): { length: number; connectedPairs: number } {
  const n = graph.length;
  let sum = 0;
  let pairs = 0;
  for (let s = 0; s < n; s++) {
    const d = bfsDistances(graph, s);
    for (let t = 0; t < n; t++) {
      if (t !== s && d[t]! > 0) {
        sum += d[t]!;
        pairs++;
      }
    }
  }
  return { length: pairs ? sum / pairs : 0, connectedPairs: n > 1 ? pairs / (n * (n - 1)) : 1 };
}

/** Degree → number of nodes, for degrees with at least one node. */
export function degreeHistogram(graph: Graph | Adjacency): { degree: number; count: number }[] {
  const counts = new Map<number, number>();
  for (const nbrs of graph) {
    const k = nbrs instanceof Set ? nbrs.size : nbrs.length;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([degree, count]) => ({ degree, count }));
}

export function maxDegree(graph: Graph | Adjacency): number {
  let m = 0;
  for (const nbrs of graph) m = Math.max(m, nbrs instanceof Set ? nbrs.size : nbrs.length);
  return m;
}

/* ---------- Watts–Strogatz, one edge at a time ---------- */

export interface RewiringState {
  n: number;
  half: number;
  graph: Graph;
  /** Index into the lattice-edge sequence (d = 1..half, i = 0..n−1). */
  cursor: number;
  rewired: number;
}

/** Ring lattice: every node linked to its `half` nearest neighbours on each side. */
export function ringLattice(n: number, half: number): RewiringState {
  const graph: Graph = Array.from({ length: n }, () => new Set<number>());
  for (let i = 0; i < n; i++) {
    for (let d = 1; d <= half; d++) {
      const j = (i + d) % n;
      graph[i]!.add(j);
      graph[j]!.add(i);
    }
  }
  return { n, half, graph, cursor: 0, rewired: 0 };
}

export function latticeEdgeTotal(state: RewiringState): number {
  return state.n * state.half;
}

/**
 * Considers the next lattice edge (i, i + d) in the Watts–Strogatz order (all d = 1 edges
 * round the ring, then d = 2, …). With probability p the far end is moved to a uniformly
 * random node, avoiding self-loops and duplicate edges. Returns false when every edge has been considered.
 */
export function rewireNext(state: RewiringState, p: number, rng: Rng): boolean {
  const total = latticeEdgeTotal(state);
  if (state.cursor >= total) return false;
  const d = Math.floor(state.cursor / state.n) + 1;
  const i = state.cursor % state.n;
  const j = (i + d) % state.n;
  state.cursor++;
  const g = state.graph;
  if (rng() >= p || !g[i]!.has(j) || g[i]!.size >= state.n - 1) return true;
  let target = Math.floor(rng() * state.n);
  let guard = 0;
  while ((target === i || g[i]!.has(target)) && guard++ < 8 * state.n) target = Math.floor(rng() * state.n);
  if (target === i || g[i]!.has(target)) return true;
  g[i]!.delete(j);
  g[j]!.delete(i);
  g[i]!.add(target);
  g[target]!.add(i);
  state.rewired++;
  return true;
}

/* ---------- Barabási–Albert growth, one node at a time ---------- */

export type AttachmentRule = "preferential" | "uniform";

export interface GrowthState {
  m: number;
  graph: Graph;
  /** Each edge contributes both endpoints, so a uniform pick from this list is degree-proportional. */
  stubs: number[];
}

/** Seed: a complete graph on m + 1 nodes. */
export function createGrowth(m: number): GrowthState {
  const core = m + 1;
  const graph: Graph = Array.from({ length: core }, () => new Set<number>());
  const stubs: number[] = [];
  for (let i = 0; i < core; i++) {
    for (let j = i + 1; j < core; j++) {
      graph[i]!.add(j);
      graph[j]!.add(i);
      stubs.push(i, j);
    }
  }
  return { m, graph, stubs };
}

/** Adds one node with m distinct links: targets chosen in proportion to degree (preferential) or uniformly. Returns the new node's index. */
export function addNode(state: GrowthState, rule: AttachmentRule, rng: Rng): number {
  const v = state.graph.length;
  const targets = new Set<number>();
  let guard = 0;
  while (targets.size < Math.min(state.m, v) && guard++ < 100 * state.m) {
    targets.add(rule === "preferential" ? state.stubs[Math.floor(rng() * state.stubs.length)]! : Math.floor(rng() * v));
  }
  state.graph.push(new Set());
  for (const t of targets) {
    state.graph[v]!.add(t);
    state.graph[t]!.add(v);
    state.stubs.push(v, t);
  }
  return v;
}

/** Least-squares slope of log10(count) on log10(degree) for degrees ≥ kMin: a rough tail exponent estimate. */
export function logLogSlope(hist: { degree: number; count: number }[], kMin: number): number | null {
  const pts = hist.filter((h) => h.degree >= kMin && h.count > 0).map((h) => [Math.log10(h.degree), Math.log10(h.count)] as const);
  if (pts.length < 3) return null;
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  let num = 0;
  let den = 0;
  for (const [x, y] of pts) {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  }
  return den > 0 ? num / den : null;
}

/* ---------- Incremental force layout ---------- */

export interface Positions {
  x: number[];
  y: number[];
}

/** A few Fruchterman–Reingold-style iterations on positions in the unit square; new nodes are placed near a neighbour. */
export function relaxLayout(graph: Graph, pos: Positions, rng: Rng, iterations: number, temperature = 0.02): void {
  const n = graph.length;
  while (pos.x.length < n) {
    const v = pos.x.length;
    const anchor = [...graph[v]!].find((u) => u < v);
    pos.x.push((anchor !== undefined ? pos.x[anchor]! : 0.5) + (rng() - 0.5) * 0.08);
    pos.y.push((anchor !== undefined ? pos.y[anchor]! : 0.5) + (rng() - 0.5) * 0.08);
  }
  if (n < 2) return;
  const k = 0.6 * Math.sqrt(1 / n);
  const dx = new Float64Array(n);
  const dy = new Float64Array(n);
  for (let it = 0; it < iterations; it++) {
    dx.fill(0);
    dy.fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const ddx = pos.x[i]! - pos.x[j]!;
        const ddy = pos.y[i]! - pos.y[j]!;
        const d2 = Math.max(ddx * ddx + ddy * ddy, 1e-6);
        const f = (k * k) / d2;
        dx[i] = dx[i]! + ddx * f;
        dy[i] = dy[i]! + ddy * f;
        dx[j] = dx[j]! - ddx * f;
        dy[j] = dy[j]! - ddy * f;
      }
    }
    for (let a = 0; a < n; a++) {
      for (const b of graph[a]!) {
        if (b <= a) continue;
        const ddx = pos.x[a]! - pos.x[b]!;
        const ddy = pos.y[a]! - pos.y[b]!;
        const d = Math.max(Math.hypot(ddx, ddy), 1e-3);
        const f = d / k;
        dx[a] = dx[a]! - ddx * f;
        dy[a] = dy[a]! - ddy * f;
        dx[b] = dx[b]! + ddx * f;
        dy[b] = dy[b]! + ddy * f;
      }
    }
    for (let i = 0; i < n; i++) {
      const gx = dx[i]! - (pos.x[i]! - 0.5) * 0.8;
      const gy = dy[i]! - (pos.y[i]! - 0.5) * 0.8;
      const len = Math.max(Math.hypot(gx, gy), 1e-9);
      const move = Math.min(len, temperature);
      pos.x[i] = Math.min(1, Math.max(0, pos.x[i]! + (gx / len) * move));
      pos.y[i] = Math.min(1, Math.max(0, pos.y[i]! + (gy / len) * move));
    }
  }
}

import type { Adjacency } from "./contagion";

/**
 * Node betweenness centrality on the subgraph of `alive` nodes (Brandes' algorithm,
 * unweighted). Each unordered pair is counted once. Dead nodes get 0.
 */
export function betweenness(adjacency: Adjacency, alive: Uint8Array): Float64Array {
  const n = adjacency.length;
  const cb = new Float64Array(n);
  const sigma = new Float64Array(n);
  const dist = new Int32Array(n);
  const delta = new Float64Array(n);
  const order = new Int32Array(n);
  const queue = new Int32Array(n);
  const preds: number[][] = Array.from({ length: n }, () => []);
  for (let s = 0; s < n; s++) {
    if (!alive[s]) continue;
    sigma.fill(0);
    dist.fill(-1);
    delta.fill(0);
    for (const p of preds) p.length = 0;
    sigma[s] = 1;
    dist[s] = 0;
    let head = 0;
    let tail = 0;
    let count = 0;
    queue[tail++] = s;
    while (head < tail) {
      const v = queue[head++]!;
      order[count++] = v;
      for (const w of adjacency[v]!) {
        if (!alive[w]) continue;
        if (dist[w]! < 0) {
          dist[w] = dist[v]! + 1;
          queue[tail++] = w;
        }
        if (dist[w] === dist[v]! + 1) {
          sigma[w] = sigma[w]! + sigma[v]!;
          preds[w]!.push(v);
        }
      }
    }
    for (let k = count - 1; k >= 0; k--) {
      const w = order[k]!;
      for (const v of preds[w]!) delta[v] = delta[v]! + (sigma[v]! / sigma[w]!) * (1 + delta[w]!);
      if (w !== s) cb[w] = cb[w]! + delta[w]!;
    }
  }
  for (let i = 0; i < n; i++) cb[i] = cb[i]! / 2;
  return cb;
}

export interface CascadeState {
  adjacency: Adjacency;
  alive: Uint8Array;
  capacity: Float64Array;
  load: Float64Array;
  /** Stage at which each node failed (−1 if alive). */
  failedAt: Int32Array;
  stage: number;
  finished: boolean;
}

/**
 * Motter–Lai set-up: initial load is betweenness on the intact network and
 * capacity = (1 + α) × initial load. Load is betweenness plus one, so every node
 * (including leaves) has positive capacity.
 */
export function createCascade(adjacency: Adjacency, tolerance: number): CascadeState {
  const n = adjacency.length;
  const alive = new Uint8Array(n).fill(1);
  const load = betweenness(adjacency, alive).map((b) => b + 1);
  const capacity = load.map((l) => (1 + tolerance) * l);
  return { adjacency, alive, capacity, load, failedAt: new Int32Array(n).fill(-1), stage: 0, finished: false };
}

/** Removes the initial target(s) at stage 0 and recomputes loads. */
export function triggerFailure(state: CascadeState, nodes: number[]): void {
  for (const i of nodes) {
    state.alive[i] = 0;
    state.failedAt[i] = 0;
  }
  state.load = betweenness(state.adjacency, state.alive).map((b, i) => (state.alive[i] ? b + 1 : 0));
}

/** One cascade stage: every live node whose load exceeds its capacity fails at once, then loads are recomputed. Returns the nodes that failed. */
export function cascadeStep(state: CascadeState): number[] {
  if (state.finished) return [];
  const failed: number[] = [];
  for (let i = 0; i < state.alive.length; i++) if (state.alive[i] && state.load[i]! > state.capacity[i]! + 1e-9) failed.push(i);
  state.stage++;
  if (failed.length === 0) {
    state.finished = true;
    return failed;
  }
  for (const i of failed) {
    state.alive[i] = 0;
    state.failedAt[i] = state.stage;
  }
  state.load = betweenness(state.adjacency, state.alive).map((b, i) => (state.alive[i] ? b + 1 : 0));
  return failed;
}

/** Size of the largest connected component among live nodes. */
export function largestComponent(adjacency: Adjacency, alive: Uint8Array): number {
  const seen = new Uint8Array(adjacency.length);
  let best = 0;
  const stack: number[] = [];
  for (let s = 0; s < adjacency.length; s++) {
    if (!alive[s] || seen[s]) continue;
    let size = 0;
    seen[s] = 1;
    stack.push(s);
    while (stack.length) {
      const v = stack.pop()!;
      size++;
      for (const w of adjacency[v]!) {
        if (alive[w] && !seen[w]) {
          seen[w] = 1;
          stack.push(w);
        }
      }
    }
    best = Math.max(best, size);
  }
  return best;
}

export function aliveCount(state: CascadeState): number {
  let c = 0;
  for (let i = 0; i < state.alive.length; i++) c += state.alive[i]!;
  return c;
}

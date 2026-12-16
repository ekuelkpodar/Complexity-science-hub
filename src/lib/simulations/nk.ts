import type { Rng } from "./rng";

export interface NKLandscape {
  n: number;
  k: number;
  /** tables[i][pattern]: contribution of locus i given its own allele and those of its K right-hand neighbours (cyclic). */
  tables: Float64Array[];
}

/** Random NK landscape: each of the N contribution tables holds 2^(K+1) independent U(0, 1) values. */
export function createNK(n: number, k: number, rng: Rng): NKLandscape {
  const kk = Math.min(Math.max(0, k), n - 1);
  const tables = Array.from({ length: n }, () => {
    const t = new Float64Array(2 ** (kk + 1));
    for (let j = 0; j < t.length; j++) t[j] = rng();
    return t;
  });
  return { n, k: kk, tables };
}

/** Genotypes are integers; bit i is the allele at locus i. Fitness is the mean of the N contributions, in [0, 1]. */
export function nkFitness(land: NKLandscape, genotype: number): number {
  const { n, k, tables } = land;
  let total = 0;
  for (let i = 0; i < n; i++) {
    let pattern = 0;
    for (let j = 0; j <= k; j++) pattern |= ((genotype >> ((i + j) % n)) & 1) << j;
    total += tables[i]![pattern]!;
  }
  return total / n;
}

/** Fitness of every genotype (2^N values). */
export function allFitness(land: NKLandscape): Float64Array {
  const out = new Float64Array(2 ** land.n);
  for (let g = 0; g < out.length; g++) out[g] = nkFitness(land, g);
  return out;
}

/** Genotypes fitter than all N one-mutant neighbours. */
export function localOptima(land: NKLandscape, fitness: Float64Array): number[] {
  const optima: number[] = [];
  for (let g = 0; g < fitness.length; g++) {
    let isPeak = true;
    for (let i = 0; i < land.n && isPeak; i++) if (fitness[g ^ (1 << i)]! >= fitness[g]!) isPeak = false;
    if (isPeak) optima.push(g);
  }
  return optima;
}

export function hamming(a: number, b: number): number {
  let x = a ^ b;
  let c = 0;
  while (x) {
    x &= x - 1;
    c++;
  }
  return c;
}

export type WalkRule = "random-uphill" | "steepest";

/**
 * One adaptive-walk step: among the N one-mutant neighbours that are strictly fitter,
 * move to a random one ("random-uphill") or the fittest ("steepest").
 * Returns the next genotype, or null at a local optimum.
 */
export function walkStep(land: NKLandscape, fitness: Float64Array, genotype: number, rule: WalkRule, rng: Rng): number | null {
  const better: number[] = [];
  for (let i = 0; i < land.n; i++) {
    const m = genotype ^ (1 << i);
    if (fitness[m]! > fitness[genotype]!) better.push(m);
  }
  if (better.length === 0) return null;
  if (rule === "steepest") return better.reduce((a, b) => (fitness[b]! > fitness[a]! ? b : a));
  return better[Math.floor(rng() * better.length)]!;
}

export function argmax(values: Float64Array): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i]! > values[best]!) best = i;
  return best;
}

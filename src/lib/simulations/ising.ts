import type { Rng } from "./rng";

export interface IsingState {
  size: number;
  /** +1 or −1 per site, row-major. */
  spins: Int8Array;
}

export function createIsing(size: number, init: "up" | "random", rng: Rng): IsingState {
  const spins = new Int8Array(size * size);
  for (let i = 0; i < spins.length; i++) spins[i] = init === "up" ? 1 : rng() < 0.5 ? 1 : -1;
  return { size, spins };
}

/** Sum of the four nearest-neighbour spins of site i (periodic boundaries). */
export function neighbourSum(state: IsingState, i: number): number {
  const L = state.size;
  const x = i % L;
  const y = (i - x) / L;
  const s = state.spins;
  return s[y * L + ((x + 1) % L)]! + s[y * L + ((x - 1 + L) % L)]! + s[((y + 1) % L) * L + x]! + s[((y - 1 + L) % L) * L + x]!;
}

/** Energy change from flipping site i, for H = −J Σ⟨ij⟩ s_i s_j − h Σ s_i with J = 1. */
export function flipDeltaE(state: IsingState, i: number, field: number): number {
  return 2 * state.spins[i]! * (neighbourSum(state, i) + field);
}

/**
 * `sweeps` Metropolis sweeps; one sweep is N = L² attempted flips at uniformly random sites.
 * A flip is accepted with probability min(1, e^{−ΔE/T}) (k_B = 1). Mutates the state.
 */
export function metropolis(state: IsingState, temperature: number, field: number, sweeps: number, rng: Rng): void {
  const n = state.spins.length;
  const beta = 1 / Math.max(temperature, 1e-9);
  for (let t = 0; t < sweeps * n; t++) {
    const i = Math.floor(rng() * n);
    const dE = flipDeltaE(state, i, field);
    if (dE <= 0 || rng() < Math.exp(-beta * dE)) state.spins[i] = -state.spins[i]! as 1 | -1;
  }
}

/** Mean spin m = (1/N) Σ s_i. */
export function magnetisation(state: IsingState): number {
  let m = 0;
  for (let i = 0; i < state.spins.length; i++) m += state.spins[i]!;
  return m / state.spins.length;
}

/** Energy per site for J = 1, counting each bond once. */
export function energyPerSite(state: IsingState, field: number): number {
  const L = state.size;
  const s = state.spins;
  let e = 0;
  for (let y = 0; y < L; y++) {
    for (let x = 0; x < L; x++) {
      const v = s[y * L + x]!;
      e -= v * (s[y * L + ((x + 1) % L)]! + s[((y + 1) % L) * L + x]!) + field * v;
    }
  }
  return e / s.length;
}

/** Onsager's exact critical temperature of the square-lattice model, 2 / ln(1 + √2). */
export const ONSAGER_TC = 2 / Math.log(1 + Math.SQRT2);

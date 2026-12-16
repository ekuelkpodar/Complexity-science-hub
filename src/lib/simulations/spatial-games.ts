import type { Rng } from "./rng";

export const COOPERATE = 0;
export const DEFECT = 1;

export interface SpatialGameState {
  size: number;
  strategy: Uint8Array;
  /** Strategy before the last update, used to colour changes. */
  previous: Uint8Array;
  payoff: Float64Array;
}

export function createSpatialGame(size: number, defectorShare: number, rng: Rng): SpatialGameState {
  const strategy = new Uint8Array(size * size);
  for (let i = 0; i < strategy.length; i++) strategy[i] = rng() < defectorShare ? DEFECT : COOPERATE;
  return { size, strategy, previous: strategy.slice(), payoff: new Float64Array(size * size) };
}

/** All cooperators except a single defector in the centre. */
export function singleDefector(size: number): SpatialGameState {
  const strategy = new Uint8Array(size * size);
  strategy[Math.floor(size / 2) * size + Math.floor(size / 2)] = DEFECT;
  return { size, strategy, previous: strategy.slice(), payoff: new Float64Array(size * size) };
}

/** Weak Prisoner's Dilemma payoff to `me` against `other`: R = 1, T = b, S = P = 0. */
export function pdPayoff(me: number, other: number, b: number): number {
  if (me === COOPERATE) return other === COOPERATE ? 1 : 0;
  return other === COOPERATE ? b : 0;
}

function forEachNeighbourhood(L: number, i: number, fn: (j: number) => void) {
  const x = i % L;
  const y = (i - x) / L;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) fn(((y + dy + L) % L) * L + ((x + dx + L) % L));
}

/**
 * One synchronous round of the Nowak–May spatial game: every cell plays the
 * one-shot game with its eight neighbours and itself (periodic boundaries), then
 * adopts the strategy of the highest-scoring cell in that neighbourhood
 * (keeping its own strategy on ties with itself). Mutates the state.
 */
export function stepSpatialGame(state: SpatialGameState, b: number): void {
  const L = state.size;
  const s = state.strategy;
  for (let i = 0; i < s.length; i++) {
    let total = 0;
    forEachNeighbourhood(L, i, (j) => (total += pdPayoff(s[i]!, s[j]!, b)));
    state.payoff[i] = total;
  }
  state.previous = s.slice();
  const next = s.slice();
  for (let i = 0; i < s.length; i++) {
    let best = state.payoff[i]!;
    let bestStrategy = state.previous[i]!;
    forEachNeighbourhood(L, i, (j) => {
      if (state.payoff[j]! > best) {
        best = state.payoff[j]!;
        bestStrategy = state.previous[j]!;
      }
    });
    next[i] = bestStrategy;
  }
  state.strategy = next;
}

export function cooperatorShare(state: SpatialGameState): number {
  let c = 0;
  for (let i = 0; i < state.strategy.length; i++) if (state.strategy[i] === COOPERATE) c++;
  return c / state.strategy.length;
}

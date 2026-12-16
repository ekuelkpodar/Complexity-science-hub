import type { Rng } from "./rng";

export const EMPTY = 0;
export const GROUP_A = 1;
export const GROUP_B = 2;

export interface SchellingState {
  width: number;
  height: number;
  cells: Uint8Array;
}

/** Grid with a fraction `vacancy` of empty cells and the rest split evenly between two groups, in random positions. */
export function createSchelling(width: number, height: number, vacancy: number, rng: Rng): SchellingState {
  const n = width * height;
  const empty = Math.round(n * vacancy);
  const a = Math.round((n - empty) / 2);
  const cells = new Uint8Array(n);
  for (let i = 0; i < n; i++) cells[i] = i < empty ? EMPTY : i < empty + a ? GROUP_A : GROUP_B;
  shuffle(cells, rng);
  return { width, height, cells };
}

export function shuffle<T extends { length: number; [i: number]: number }>(array: T, rng: Rng): T {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = array[i]!;
    array[i] = array[j]!;
    array[j] = t;
  }
  return array;
}

/** Like and occupied counts among the eight neighbours of cell i (toroidal). */
export function neighbourCounts(state: SchellingState, i: number): { like: number; occupied: number } {
  const { width: w, height: h, cells } = state;
  const x = i % w;
  const y = (i - x) / w;
  const me = cells[i];
  let like = 0;
  let occupied = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const v = cells[((y + dy + h) % h) * w + ((x + dx + w) % w)];
      if (v === EMPTY) continue;
      occupied++;
      if (v === me) like++;
    }
  }
  return { like, occupied };
}

/** An agent is unhappy when the share of like neighbours among occupied neighbours is below `threshold`. Agents with no neighbours are content. */
export function isUnhappy(state: SchellingState, i: number, threshold: number): boolean {
  if (state.cells[i] === EMPTY) return false;
  const { like, occupied } = neighbourCounts(state, i);
  return occupied > 0 && like / occupied < threshold;
}

/**
 * One round: every agent that is unhappy at the start of the round, taken in random
 * order, moves to a uniformly random empty cell (if it is still unhappy when its turn comes).
 * Mutates the grid; returns the number of moves.
 */
export function stepSchelling(state: SchellingState, threshold: number, rng: Rng): number {
  const unhappy: number[] = [];
  const empties: number[] = [];
  for (let i = 0; i < state.cells.length; i++) {
    if (state.cells[i] === EMPTY) empties.push(i);
    else if (isUnhappy(state, i, threshold)) unhappy.push(i);
  }
  if (empties.length === 0) return 0;
  const order = shuffle(Int32Array.from(unhappy), rng);
  let moves = 0;
  for (const i of order) {
    if (!isUnhappy(state, i, threshold)) continue;
    const k = Math.floor(rng() * empties.length);
    const target = empties[k]!;
    state.cells[target] = state.cells[i]!;
    state.cells[i] = EMPTY;
    empties[k] = i;
    moves++;
  }
  return moves;
}

export interface SchellingStats {
  /** Share of agents that are unhappy. */
  unhappy: number;
  /** Mean share of like neighbours over agents with at least one neighbour. */
  similarity: number;
}

export function schellingStats(state: SchellingState, threshold: number): SchellingStats {
  let agents = 0;
  let unhappy = 0;
  let simSum = 0;
  let simCount = 0;
  for (let i = 0; i < state.cells.length; i++) {
    if (state.cells[i] === EMPTY) continue;
    agents++;
    const { like, occupied } = neighbourCounts(state, i);
    if (occupied > 0) {
      simSum += like / occupied;
      simCount++;
      if (like / occupied < threshold) unhappy++;
    }
  }
  return { unhappy: agents ? unhappy / agents : 0, similarity: simCount ? simSum / simCount : 0 };
}

import { gaussian } from "./kuramoto";
import type { Rng } from "./rng";

/** Heritable traits of a forager. */
export interface Genome {
  /** Distance moved per step (cells). */
  speed: number;
  /** Radius within which food is detected (cells). */
  sense: number;
}

export const TRAIT_RANGES = { speed: [0.2, 3], sense: [0, 8] } as const;

export interface ALifeParams {
  /** Probability per step that an empty cell regrows food. */
  regrowth: number;
  /** Standard deviation of trait mutation, as a fraction of each trait's range. */
  mutation: number;
  /** Energy gained from one food item. */
  foodEnergy: number;
  /** Energy at which an agent splits into two. */
  reproduceAt: number;
}

export const DEFAULT_ALIFE: ALifeParams = { regrowth: 0.004, mutation: 0.05, foodEnergy: 6, reproduceAt: 20 };
export const MAX_AGENTS = 700;

/** Metabolic cost per step: 0.1 + 0.12·speed² + 0.05·sense. */
export function metabolicCost(g: Genome): number {
  return 0.1 + 0.12 * g.speed * g.speed + 0.05 * g.sense;
}

export interface Agent extends Genome {
  x: number;
  y: number;
  heading: number;
  energy: number;
  generation: number;
}

export interface ALifeState {
  width: number;
  height: number;
  food: Uint8Array;
  agents: Agent[];
  step: number;
  births: number;
  deaths: number;
}

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

export function createALife(width: number, height: number, agents: number, rng: Rng): ALifeState {
  const food = new Uint8Array(width * height);
  for (let i = 0; i < food.length; i++) food[i] = rng() < 0.25 ? 1 : 0;
  const list: Agent[] = [];
  for (let a = 0; a < agents; a++) {
    list.push({
      x: rng() * width,
      y: rng() * height,
      heading: rng() * 2 * Math.PI,
      energy: 10,
      generation: 0,
      speed: 0.5 + rng() * 2,
      sense: rng() * 6,
    });
  }
  return { width, height, food, agents: list, step: 0, births: 0, deaths: 0 };
}

/** Offspring genome: each trait plus Gaussian noise of sd = mutation × range, clamped to its range. */
export function mutate(g: Genome, mutation: number, rng: Rng): Genome {
  const [s0, s1] = TRAIT_RANGES.speed;
  const [r0, r1] = TRAIT_RANGES.sense;
  return {
    speed: clamp(g.speed + (mutation > 0 ? mutation * (s1 - s0) * gaussian(rng) : 0), TRAIT_RANGES.speed),
    sense: clamp(g.sense + (mutation > 0 ? mutation * (r1 - r0) * gaussian(rng) : 0), TRAIT_RANGES.sense),
  };
}

function nearestFood(state: ALifeState, a: Agent): [number, number] | null {
  const r = Math.floor(a.sense);
  if (r < 1) return null;
  const { width: w, height: h } = state;
  const cx = Math.floor(a.x);
  const cy = Math.floor(a.y);
  let best: [number, number] | null = null;
  let bestD = Infinity;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = dx * dx + dy * dy;
      if (d > a.sense * a.sense || d >= bestD) continue;
      if (state.food[((cy + dy + h) % h) * w + ((cx + dx + w) % w)]) {
        bestD = d;
        best = [dx, dy];
      }
    }
  }
  return best;
}

/**
 * One step. Each agent (in random order) heads for the nearest food it can sense, or
 * otherwise turns by a small random angle; moves `speed` cells on the torus; eats food in its
 * cell; pays its metabolic cost; dies at zero energy; and splits in two when its energy
 * reaches the reproduction level (half the energy each, child genome mutated).
 * Then each empty cell regrows food with probability `regrowth`. Mutates the state.
 */
export function stepALife(state: ALifeState, p: ALifeParams, rng: Rng): void {
  const { width: w, height: h } = state;
  const order = state.agents.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const born: Agent[] = [];
  for (const idx of order) {
    const a = state.agents[idx]!;
    const target = nearestFood(state, a);
    if (target && (target[0] !== 0 || target[1] !== 0)) a.heading = Math.atan2(target[1], target[0]);
    else if (!target) a.heading += (rng() - 0.5) * 0.8;
    const dist = target ? Math.min(a.speed, Math.hypot(target[0], target[1])) : a.speed;
    a.x = (((a.x + Math.cos(a.heading) * dist) % w) + w) % w;
    a.y = (((a.y + Math.sin(a.heading) * dist) % h) + h) % h;
    const cell = Math.floor(a.y) * w + Math.floor(a.x);
    if (state.food[cell]) {
      state.food[cell] = 0;
      a.energy += p.foodEnergy;
    }
    a.energy -= metabolicCost(a);
    if (a.energy >= p.reproduceAt && state.agents.length + born.length < MAX_AGENTS) {
      a.energy /= 2;
      born.push({ ...mutate(a, p.mutation, rng), x: a.x, y: a.y, heading: rng() * 2 * Math.PI, energy: a.energy, generation: a.generation + 1 });
    }
  }
  const before = state.agents.length;
  state.agents = state.agents.filter((a) => a.energy > 0).concat(born);
  state.deaths += before - (state.agents.length - born.length);
  state.births += born.length;
  for (let i = 0; i < state.food.length; i++) if (!state.food[i] && rng() < p.regrowth) state.food[i] = 1;
  state.step++;
}

export function traitMeans(state: ALifeState): { speed: number; sense: number; generation: number } {
  const n = state.agents.length;
  if (n === 0) return { speed: 0, sense: 0, generation: 0 };
  let speed = 0;
  let sense = 0;
  let generation = 0;
  for (const a of state.agents) {
    speed += a.speed;
    sense += a.sense;
    generation += a.generation;
  }
  return { speed: speed / n, sense: sense / n, generation: generation / n };
}

export function foodCount(state: ALifeState): number {
  let c = 0;
  for (let i = 0; i < state.food.length; i++) c += state.food[i]!;
  return c;
}

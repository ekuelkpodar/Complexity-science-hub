import type { Rng } from "./rng";

export interface BoidsState {
  count: number;
  width: number;
  height: number;
  x: Float64Array;
  y: Float64Array;
  vx: Float64Array;
  vy: Float64Array;
}

export interface BoidsParams {
  /** Interaction radius in pixels. */
  radius: number;
  separation: number;
  alignment: number;
  cohesion: number;
  /** Speed limits in pixels per second. */
  minSpeed: number;
  maxSpeed: number;
}

export const DEFAULT_BOIDS_PARAMS: BoidsParams = { radius: 50, separation: 1.5, alignment: 1, cohesion: 1, minSpeed: 40, maxSpeed: 120 };
/** Separation acts within this fraction of the interaction radius. */
export const SEPARATION_FRACTION = 0.4;

const K_SEPARATION = 320;
const K_ALIGNMENT = 1.6;
const K_COHESION = 0.9;

export function createBoids(count: number, width: number, height: number, rng: Rng, params: BoidsParams = DEFAULT_BOIDS_PARAMS): BoidsState {
  const state: BoidsState = {
    count,
    width,
    height,
    x: new Float64Array(count),
    y: new Float64Array(count),
    vx: new Float64Array(count),
    vy: new Float64Array(count),
  };
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = params.minSpeed + rng() * (params.maxSpeed - params.minSpeed) * 0.5;
    state.x[i] = rng() * width;
    state.y[i] = rng() * height;
    state.vx[i] = Math.cos(angle) * speed;
    state.vy[i] = Math.sin(angle) * speed;
  }
  return state;
}

/** Returns a state with `count` boids, keeping existing ones and adding random new ones as needed. */
export function resizePopulation(state: BoidsState, count: number, rng: Rng, params: BoidsParams = DEFAULT_BOIDS_PARAMS): BoidsState {
  const next = createBoids(count, state.width, state.height, rng, params);
  const keep = Math.min(count, state.count);
  next.x.set(state.x.subarray(0, keep));
  next.y.set(state.y.subarray(0, keep));
  next.vx.set(state.vx.subarray(0, keep));
  next.vy.set(state.vy.subarray(0, keep));
  return next;
}

/** Changes the world size, folding positions back into bounds. Mutates `state`. */
export function resizeWorld(state: BoidsState, width: number, height: number): void {
  state.width = width;
  state.height = height;
  for (let i = 0; i < state.count; i++) {
    state.x[i] = mod(state.x[i]!, width);
    state.y[i] = mod(state.y[i]!, height);
  }
}

function mod(v: number, m: number): number {
  const r = v % m;
  return r < 0 ? r + m : r;
}

/** Shortest signed displacement on a ring of length `size`. */
function wrapDelta(d: number, size: number): number {
  if (d > size / 2) return d - size;
  if (d < -size / 2) return d + size;
  return d;
}

function cellRange(c: number, cells: number): number[] {
  if (cells < 3) return Array.from({ length: cells }, (_, i) => i);
  return [(c - 1 + cells) % cells, c, (c + 1) % cells];
}

/**
 * Advances the flock by `dt` seconds in place. Neighbours are found with a
 * uniform grid whose cells are at least one interaction radius wide.
 */
export function stepBoids(state: BoidsState, params: BoidsParams, dt: number): void {
  const { count, width, height, x, y, vx, vy } = state;
  if (count === 0 || width <= 0 || height <= 0) return;
  const r = Math.max(params.radius, 1);
  const cols = Math.max(1, Math.floor(width / r));
  const rows = Math.max(1, Math.floor(height / r));
  const cw = width / cols;
  const ch = height / rows;

  // Counting sort of boids into cells.
  const cellOf = new Int32Array(count);
  const starts = new Int32Array(cols * rows + 1);
  for (let i = 0; i < count; i++) {
    const cx = Math.min(cols - 1, Math.floor(x[i]! / cw));
    const cy = Math.min(rows - 1, Math.floor(y[i]! / ch));
    const c = cy * cols + cx;
    cellOf[i] = c;
    starts[c + 1] = starts[c + 1]! + 1;
  }
  for (let c = 0; c < cols * rows; c++) starts[c + 1] = starts[c + 1]! + starts[c]!;
  const fill = starts.slice(0, cols * rows);
  const order = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    const c = cellOf[i]!;
    order[fill[c]!] = i;
    fill[c] = fill[c]! + 1;
  }

  const r2 = r * r;
  const sepR = r * SEPARATION_FRACTION;
  const ax = new Float64Array(count);
  const ay = new Float64Array(count);

  for (let i = 0; i < count; i++) {
    const xi = x[i]!;
    const yi = y[i]!;
    const c = cellOf[i]!;
    const cx = c % cols;
    const cy = (c - cx) / cols;
    let n = 0;
    let sumDx = 0;
    let sumDy = 0;
    let sumVx = 0;
    let sumVy = 0;
    let sepX = 0;
    let sepY = 0;
    for (const ny of cellRange(cy, rows)) {
      for (const nx of cellRange(cx, cols)) {
        const cell = ny * cols + nx;
        for (let k = starts[cell]!; k < starts[cell + 1]!; k++) {
          const j = order[k]!;
          if (j === i) continue;
          const dx = wrapDelta(x[j]! - xi, width);
          const dy = wrapDelta(y[j]! - yi, height);
          const d2 = dx * dx + dy * dy;
          if (d2 > r2) continue;
          n++;
          sumDx += dx;
          sumDy += dy;
          sumVx += vx[j]!;
          sumVy += vy[j]!;
          const d = Math.sqrt(d2);
          if (d < sepR && d > 1e-9) {
            const w = 1 - d / sepR;
            sepX -= (dx / d) * w;
            sepY -= (dy / d) * w;
          }
        }
      }
    }
    if (n > 0) {
      ax[i] = params.separation * K_SEPARATION * sepX + params.alignment * K_ALIGNMENT * (sumVx / n - vx[i]!) + params.cohesion * K_COHESION * (sumDx / n);
      ay[i] = params.separation * K_SEPARATION * sepY + params.alignment * K_ALIGNMENT * (sumVy / n - vy[i]!) + params.cohesion * K_COHESION * (sumDy / n);
    }
  }

  for (let i = 0; i < count; i++) {
    let nvx = vx[i]! + ax[i]! * dt;
    let nvy = vy[i]! + ay[i]! * dt;
    let speed = Math.hypot(nvx, nvy);
    if (speed < 1e-9) {
      nvx = params.minSpeed;
      nvy = 0;
      speed = params.minSpeed;
    }
    const clamped = Math.min(params.maxSpeed, Math.max(params.minSpeed, speed));
    nvx = (nvx / speed) * clamped;
    nvy = (nvy / speed) * clamped;
    vx[i] = nvx;
    vy[i] = nvy;
    // The final clamp guards against floating-point results equal to the upper bound.
    x[i] = Math.min(mod(x[i]! + nvx * dt, width), width * (1 - 1e-12));
    y[i] = Math.min(mod(y[i]! + nvy * dt, height), height * (1 - 1e-12));
  }
}

/** Polarisation in [0, 1]: length of the mean heading vector. 1 means all boids share a heading. */
export function polarisation(state: BoidsState): number {
  if (state.count === 0) return 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < state.count; i++) {
    const s = Math.hypot(state.vx[i]!, state.vy[i]!) || 1;
    sx += state.vx[i]! / s;
    sy += state.vy[i]! / s;
  }
  return Math.hypot(sx, sy) / state.count;
}

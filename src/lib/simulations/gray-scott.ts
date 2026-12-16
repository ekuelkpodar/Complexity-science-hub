/** Gray–Scott reaction–diffusion on a toroidal grid. */
export interface GrayScottParams {
  /** Feed rate F. */
  feed: number;
  /** Kill rate k. */
  kill: number;
  /** Diffusion rate of U. */
  du: number;
  /** Diffusion rate of V. */
  dv: number;
}

export const GRAY_SCOTT_PRESETS = {
  spots: { feed: 0.0367, kill: 0.0649, label: "Dividing spots" },
  worms: { feed: 0.078, kill: 0.061, label: "Worms" },
  maze: { feed: 0.029, kill: 0.057, label: "Labyrinth" },
  holes: { feed: 0.039, kill: 0.058, label: "Holes" },
  waves: { feed: 0.014, kill: 0.045, label: "Travelling waves" },
} as const;
export type GrayScottPreset = keyof typeof GRAY_SCOTT_PRESETS;

export const DEFAULT_DIFFUSION = { du: 1, dv: 0.5 };

export interface GrayScottState {
  width: number;
  height: number;
  u: Float32Array;
  v: Float32Array;
  /** Scratch buffers for the next step. */
  nu: Float32Array;
  nv: Float32Array;
}

/** U = 1, V = 0 everywhere (the trivial steady state). */
export function createGrayScott(width: number, height: number): GrayScottState {
  const n = width * height;
  return { width, height, u: new Float32Array(n).fill(1), v: new Float32Array(n), nu: new Float32Array(n), nv: new Float32Array(n) };
}

/** Sets U = 0.5, V = 0.25 in a square of half-width `r` centred on (cx, cy), wrapping at the edges. */
export function seedSquare(state: GrayScottState, cx: number, cy: number, r: number): void {
  const { width: w, height: h } = state;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const i = ((((cy + dy) % h) + h) % h) * w + ((((cx + dx) % w) + w) % w);
      state.u[i] = 0.5;
      state.v[i] = 0.25;
    }
  }
}

/**
 * `steps` explicit Euler steps (dt = 1) of
 *   ∂u/∂t = D_u ∇²u − u v² + F (1 − u),   ∂v/∂t = D_v ∇²v + u v² − (F + k) v
 * with a 3×3 Laplacian stencil (centre −1, edges 0.2, corners 0.05). Mutates the state.
 */
export function stepGrayScott(state: GrayScottState, p: GrayScottParams, steps = 1): void {
  const { width: w, height: h } = state;
  for (let s = 0; s < steps; s++) {
    const { u, v, nu, nv } = state;
    for (let y = 0; y < h; y++) {
      const ym = ((y - 1 + h) % h) * w;
      const y0 = y * w;
      const yp = ((y + 1) % h) * w;
      for (let x = 0; x < w; x++) {
        const xm = (x - 1 + w) % w;
        const xp = (x + 1) % w;
        const i = y0 + x;
        const lu = 0.2 * (u[y0 + xm]! + u[y0 + xp]! + u[ym + x]! + u[yp + x]!) + 0.05 * (u[ym + xm]! + u[ym + xp]! + u[yp + xm]! + u[yp + xp]!) - u[i]!;
        const lv = 0.2 * (v[y0 + xm]! + v[y0 + xp]! + v[ym + x]! + v[yp + x]!) + 0.05 * (v[ym + xm]! + v[ym + xp]! + v[yp + xm]! + v[yp + xp]!) - v[i]!;
        const uvv = u[i]! * v[i]! * v[i]!;
        nu[i] = Math.min(1, Math.max(0, u[i]! + p.du * lu - uvv + p.feed * (1 - u[i]!)));
        nv[i] = Math.min(1, Math.max(0, v[i]! + p.dv * lv + uvv - (p.feed + p.kill) * v[i]!));
      }
    }
    state.u = nu;
    state.v = nv;
    state.nu = u;
    state.nv = v;
  }
}

export function meanOf(values: Float32Array): number {
  let s = 0;
  for (let i = 0; i < values.length; i++) s += values[i]!;
  return values.length ? s / values.length : 0;
}

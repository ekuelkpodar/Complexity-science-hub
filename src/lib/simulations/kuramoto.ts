import type { Rng } from "./rng";

/** Standard normal sample (Box–Muller). */
export function gaussian(rng: Rng): number {
  const u = Math.max(rng(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

export interface KuramotoState {
  theta: Float64Array;
  omega: Float64Array;
  time: number;
}

/** `n` oscillators with uniformly random phases and natural frequencies drawn from N(0, spread²). */
export function createKuramoto(n: number, spread: number, rng: Rng): KuramotoState {
  const theta = new Float64Array(n);
  const omega = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    theta[i] = rng() * 2 * Math.PI;
    omega[i] = spread * gaussian(rng);
  }
  return { theta, omega, time: 0 };
}

/** Complex order parameter r·e^{iψ} = (1/N) Σ e^{iθ_j}. */
export function orderParameter(theta: ArrayLike<number>): { r: number; psi: number } {
  const n = theta.length;
  if (n === 0) return { r: 0, psi: 0 };
  let c = 0;
  let s = 0;
  for (let i = 0; i < n; i++) {
    c += Math.cos(theta[i]!);
    s += Math.sin(theta[i]!);
  }
  return { r: Math.hypot(c, s) / n, psi: Math.atan2(s, c) };
}

/**
 * One explicit Euler step of the mean-field Kuramoto model,
 * dθ_i/dt = ω_i + K r sin(ψ − θ_i), which equals ω_i + (K/N) Σ_j sin(θ_j − θ_i).
 * Mutates the state; phases are kept in [0, 2π).
 */
export function stepKuramoto(state: KuramotoState, coupling: number, dt: number): void {
  const { r, psi } = orderParameter(state.theta);
  const twoPi = 2 * Math.PI;
  for (let i = 0; i < state.theta.length; i++) {
    let t = state.theta[i]! + dt * (state.omega[i]! + coupling * r * Math.sin(psi - state.theta[i]!));
    t %= twoPi;
    if (t < 0) t += twoPi;
    state.theta[i] = t;
  }
  state.time += dt;
}

/** Critical coupling K_c = 2 / (π g(0)) for a Gaussian frequency density with standard deviation `spread` (infinite-N theory). */
export function criticalCoupling(spread: number): number {
  // 2 / (π g(0)) with g(0) = 1 / (spread √(2π)).
  return spread * 2 * Math.sqrt(2 / Math.PI);
}

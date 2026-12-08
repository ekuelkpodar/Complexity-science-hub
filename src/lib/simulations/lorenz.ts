export type Vec3 = readonly [number, number, number];

export interface LorenzParams {
  sigma: number;
  rho: number;
  beta: number;
}

export const CLASSIC_LORENZ: LorenzParams = { sigma: 10, rho: 28, beta: 8 / 3 };
/** Fixed integration step used throughout the site. */
export const LORENZ_DT = 0.005;

export function derivative([x, y, z]: Vec3, { sigma, rho, beta }: LorenzParams): Vec3 {
  return [sigma * (y - x), x * (rho - z) - y, x * y - beta * z];
}

const axpy = (a: Vec3, k: Vec3, h: number): Vec3 => [a[0] + k[0] * h, a[1] + k[1] * h, a[2] + k[2] * h];

/** One classical fourth-order Runge–Kutta step. */
export function rk4Step(state: Vec3, params: LorenzParams, dt: number = LORENZ_DT): Vec3 {
  const k1 = derivative(state, params);
  const k2 = derivative(axpy(state, k1, dt / 2), params);
  const k3 = derivative(axpy(state, k2, dt / 2), params);
  const k4 = derivative(axpy(state, k3, dt), params);
  return [
    state[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
    state[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    state[2] + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
  ];
}

/** Integrates `steps` RK4 steps and returns every state including the initial one. */
export function integrate(initial: Vec3, params: LorenzParams, steps: number, dt: number = LORENZ_DT): Vec3[] {
  const out: Vec3[] = [initial];
  let s = initial;
  for (let i = 0; i < steps; i++) {
    s = rk4Step(s, params, dt);
    out.push(s);
  }
  return out;
}

export function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function isFiniteState(s: Vec3): boolean {
  return Number.isFinite(s[0]) && Number.isFinite(s[1]) && Number.isFinite(s[2]);
}

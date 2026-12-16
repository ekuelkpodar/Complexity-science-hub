/** Lotka–Volterra predator–prey parameters. */
export interface LVParams {
  /** Prey growth rate. */
  alpha: number;
  /** Predation rate. */
  beta: number;
  /** Predator growth per prey eaten. */
  delta: number;
  /** Predator death rate. */
  gamma: number;
}

export const DEFAULT_LV: LVParams = { alpha: 1, beta: 0.1, delta: 0.075, gamma: 1.5 };

/** [prey, predators] */
export type LVState = [number, number];

export function lvDerivative([x, y]: LVState, p: LVParams): LVState {
  return [p.alpha * x - p.beta * x * y, p.delta * x * y - p.gamma * y];
}

/** One fourth-order Runge–Kutta step; populations are clamped at 0. */
export function lvStep(s: LVState, p: LVParams, dt: number): LVState {
  const k1 = lvDerivative(s, p);
  const k2 = lvDerivative([s[0] + (dt / 2) * k1[0], s[1] + (dt / 2) * k1[1]], p);
  const k3 = lvDerivative([s[0] + (dt / 2) * k2[0], s[1] + (dt / 2) * k2[1]], p);
  const k4 = lvDerivative([s[0] + dt * k3[0], s[1] + dt * k3[1]], p);
  return [
    Math.max(0, s[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])),
    Math.max(0, s[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])),
  ];
}

/** Coexistence equilibrium (γ/δ, α/β). */
export function lvEquilibrium(p: LVParams): LVState {
  return [p.gamma / p.delta, p.alpha / p.beta];
}

/** Conserved quantity V = δx − γ ln x + βy − α ln y; constant along exact orbits with x, y > 0. */
export function lvInvariant([x, y]: LVState, p: LVParams): number {
  return p.delta * x - p.gamma * Math.log(x) + p.beta * y - p.alpha * Math.log(y);
}

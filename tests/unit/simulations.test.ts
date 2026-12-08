import { describe, expect, it } from "vitest";
import { createBoids, DEFAULT_BOIDS_PARAMS, stepBoids } from "@/lib/simulations/boids";
import {
  barabasiAlbert, countSIR, erdosRenyi, INFECTED, layoutNetwork, RECOVERED, seedInfections, stepSIR, SUSCEPTIBLE, wattsStrogatz, type Adjacency,
} from "@/lib/simulations/contagion";
import { createGrid, population, randomize, step, toggleCell } from "@/lib/simulations/life";
import { bifurcationData, classifyLongRun, detectPeriod, orbit } from "@/lib/simulations/logistic";
import { CLASSIC_LORENZ, distance, integrate, rk4Step, type Vec3 } from "@/lib/simulations/lorenz";
import { mulberry32 } from "@/lib/simulations/rng";

function gridFrom(width: number, height: number, cells: [number, number][]): Uint8Array {
  const g = createGrid(width, height);
  for (const [x, y] of cells) g[y * width + x] = 1;
  return g;
}

describe("rng", () => {
  it("is deterministic and in [0, 1)", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("Game of Life", () => {
  it("blinker oscillates with period 2", () => {
    const g0 = gridFrom(5, 5, [[1, 2], [2, 2], [3, 2]]);
    const g1 = step(g0, 5, 5, "fixed");
    expect([...g1]).toEqual([...gridFrom(5, 5, [[2, 1], [2, 2], [2, 3]])]);
    expect([...step(g1, 5, 5, "fixed")]).toEqual([...g0]);
  });
  it("block is stable", () => {
    const g = gridFrom(4, 4, [[1, 1], [2, 1], [1, 2], [2, 2]]);
    expect([...step(g, 4, 4, "wrap")]).toEqual([...g]);
  });
  it("glider keeps population 5 on a wrapping grid and returns after 4 * width generations", () => {
    const start = gridFrom(8, 8, [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]);
    let g = start;
    for (let i = 0; i < 32; i++) {
      g = step(g, 8, 8, "wrap");
      expect(population(g)).toBe(5);
    }
    expect([...g]).toEqual([...start]);
  });
  it("fixed and wrap boundaries differ at an edge", () => {
    const g = gridFrom(5, 5, [[0, 1], [0, 2], [0, 3]]);
    const wrapped = gridFrom(5, 5, [[4, 2], [0, 2], [1, 2]]);
    expect([...step(g, 5, 5, "wrap")]).toEqual([...wrapped]);
    expect([...step(g, 5, 5, "fixed")]).toEqual([...gridFrom(5, 5, [[0, 2], [1, 2]])]);
  });
  it("randomize respects density and toggleCell does not mutate", () => {
    const g = randomize(50, 50, 0.3, mulberry32(1));
    expect(population(g) / 2500).toBeGreaterThan(0.25);
    expect(population(g) / 2500).toBeLessThan(0.35);
    const t = toggleCell(g, 50, 0, 0);
    expect(t[0]).toBe(g[0] ? 0 : 1);
    expect(t).not.toBe(g);
  });
});

describe("Lorenz system", () => {
  it("origin is a fixed point", () => {
    expect(rk4Step([0, 0, 0], CLASSIC_LORENZ)).toEqual([0, 0, 0]);
  });
  it("stays bounded for the classic parameters", () => {
    for (const s of integrate([1, 1, 1], CLASSIC_LORENZ, 20000)) {
      expect(Math.abs(s[0])).toBeLessThan(30);
      expect(Math.abs(s[1])).toBeLessThan(40);
      expect(s[2]).toBeGreaterThan(-1);
      expect(s[2]).toBeLessThan(60);
    }
  });
  it("trajectories 1e-8 apart separate by more than 1", () => {
    let a: Vec3 = [1, 1, 1];
    let b: Vec3 = [1 + 1e-8, 1, 1];
    let maxSeparation = 0;
    for (let i = 0; i < 10000; i++) {
      a = rk4Step(a, CLASSIC_LORENZ);
      b = rk4Step(b, CLASSIC_LORENZ);
      maxSeparation = Math.max(maxSeparation, distance(a, b));
    }
    expect(maxSeparation).toBeGreaterThan(1);
  });
});

describe("Logistic map", () => {
  it("r = 2.5 converges to 0.6", () => {
    const o = orbit(2.5, 0.2, 200);
    expect(o[200]).toBeCloseTo(0.6, 10);
    expect(classifyLongRun(2.5).kind).toBe("fixed-point");
  });
  it("r = 3.2 has period 2", () => {
    expect(detectPeriod(3.2)).toBe(2);
    expect(classifyLongRun(3.2)).toEqual({ kind: "periodic", period: 2 });
  });
  it("r = 3.5 has period 4 and r = 3.9 has no low period", () => {
    expect(detectPeriod(3.5)).toBe(4);
    expect(detectPeriod(3.9)).toBeNull();
    expect(classifyLongRun(3.9).kind).toBe("chaotic-or-high-period");
  });
  it("bifurcation data has the documented shape and range", () => {
    const d = bifurcationData(2.8, 4, 50);
    expect(d.perColumn).toBe(200);
    expect(d.values.length).toBe(50 * 200);
    expect(Math.min(...d.values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...d.values)).toBeLessThanOrEqual(1);
  });
});

describe("Boids", () => {
  it("preserves population, bounds and speed limits", () => {
    const params = { ...DEFAULT_BOIDS_PARAMS, radius: 60 };
    const state = createBoids(150, 400, 300, mulberry32(3), params);
    for (let i = 0; i < 300; i++) stepBoids(state, params, 1 / 60);
    expect(state.count).toBe(150);
    expect(state.x.length).toBe(150);
    for (let i = 0; i < state.count; i++) {
      expect(state.x[i]).toBeGreaterThanOrEqual(0);
      expect(state.x[i]).toBeLessThan(400);
      expect(state.y[i]).toBeGreaterThanOrEqual(0);
      expect(state.y[i]).toBeLessThan(300);
      const speed = Math.hypot(state.vx[i]!, state.vy[i]!);
      expect(speed).toBeGreaterThanOrEqual(params.minSpeed - 1e-6);
      expect(speed).toBeLessThanOrEqual(params.maxSpeed + 1e-6);
    }
  });
  it("works when the world is smaller than the interaction radius", () => {
    const params = { ...DEFAULT_BOIDS_PARAMS, radius: 120 };
    const state = createBoids(20, 100, 100, mulberry32(5), params);
    for (let i = 0; i < 50; i++) stepBoids(state, params, 1 / 60);
    expect([...state.x].every((v) => Number.isFinite(v) && v >= 0 && v < 100)).toBe(true);
  });
});

function expectSimpleUndirected(adjacency: Adjacency, n: number) {
  expect(adjacency.length).toBe(n);
  adjacency.forEach((nbrs, i) => {
    expect(nbrs).not.toContain(i);
    expect(new Set(nbrs).size).toBe(nbrs.length);
    for (const j of nbrs) expect(adjacency[j]).toContain(i);
  });
}

describe("Network contagion", () => {
  const generators = { erdosRenyi, wattsStrogatz, barabasiAlbert };
  for (const [name, generate] of Object.entries(generators)) {
    it(`${name} builds a simple undirected graph near the target degree`, () => {
      const adjacency = generate(120, 6, mulberry32(11));
      expectSimpleUndirected(adjacency, 120);
      const mean = adjacency.reduce((s, a) => s + a.length, 0) / 120;
      expect(mean).toBeGreaterThan(4.5);
      expect(mean).toBeLessThan(7.5);
    });
  }
  it("layout returns normalised finite positions", () => {
    const adjacency = wattsStrogatz(60, 4, mulberry32(2));
    const { x, y } = layoutNetwork(adjacency, mulberry32(2), 40);
    expect(x.length).toBe(60);
    for (let i = 0; i < 60; i++) {
      expect(x[i]).toBeGreaterThanOrEqual(0);
      expect(x[i]).toBeLessThanOrEqual(1);
      expect(y[i]).toBeGreaterThanOrEqual(0);
      expect(y[i]).toBeLessThanOrEqual(1);
    }
  });
  it("beta = 0 never infects", () => {
    const rng = mulberry32(4);
    const adjacency = erdosRenyi(80, 6, rng);
    let states = seedInfections(80, 5, rng);
    for (let i = 0; i < 30; i++) states = stepSIR(states, adjacency, 0, 0, rng);
    expect(countSIR(states)).toEqual({ susceptible: 75, infected: 5, recovered: 0 });
  });
  it("gamma = 1 recovers every infected node after one step", () => {
    const rng = mulberry32(9);
    const adjacency = erdosRenyi(80, 6, rng);
    const before = seedInfections(80, 8, rng);
    const after = stepSIR(before, adjacency, 0.5, 1, rng);
    before.forEach((s, i) => {
      if (s === INFECTED) expect(after[i]).toBe(RECOVERED);
    });
  });
  it("conserves S + I + R and never un-recovers", () => {
    const rng = mulberry32(21);
    const adjacency = barabasiAlbert(150, 4, rng);
    let states = seedInfections(150, 3, rng);
    for (let i = 0; i < 60; i++) {
      const next = stepSIR(states, adjacency, 0.3, 0.2, rng);
      const c = countSIR(next);
      expect(c.susceptible + c.infected + c.recovered).toBe(150);
      next.forEach((s, j) => {
        if (states[j] === RECOVERED) expect(s).toBe(RECOVERED);
        if (states[j] === INFECTED) expect(s).not.toBe(SUSCEPTIBLE);
      });
      states = next;
    }
  });
});

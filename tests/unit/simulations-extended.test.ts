import { describe, expect, it } from "vitest";
import { createALife, DEFAULT_ALIFE, metabolicCost, mutate, stepALife, TRAIT_RANGES } from "@/lib/simulations/alife";
import { aliveCount, betweenness, cascadeStep, createCascade, largestComponent, triggerFailure } from "@/lib/simulations/cascade";
import { barabasiAlbert, type Adjacency } from "@/lib/simulations/contagion";
import { createGrayScott, GRAY_SCOTT_PRESETS, DEFAULT_DIFFUSION, meanOf, seedSquare, stepGrayScott } from "@/lib/simulations/gray-scott";
import { createIsing, energyPerSite, flipDeltaE, magnetisation, metropolis, ONSAGER_TC } from "@/lib/simulations/ising";
import { createKuramoto, criticalCoupling, orderParameter, stepKuramoto } from "@/lib/simulations/kuramoto";
import { DEFAULT_LV, lvEquilibrium, lvInvariant, lvStep, type LVState } from "@/lib/simulations/lotka-volterra";
import { alpha, createMinorityGame, playRound, volatility } from "@/lib/simulations/minority-game";
import {
  addNode, averageClustering, averagePathLength, createGrowth, degreeHistogram, edgeCount, latticeEdgeTotal, maxDegree, relaxLayout, rewireNext, ringLattice,
} from "@/lib/simulations/networks";
import { allFitness, createNK, hamming, localOptima, nkFitness, walkStep } from "@/lib/simulations/nk";
import { createPercolation, findRoot, occupyTo, spanningRoot } from "@/lib/simulations/percolation";
import { mulberry32 } from "@/lib/simulations/rng";
import { createSandpile, dropGrain, logBinned, relax, totalGrains } from "@/lib/simulations/sandpile";
import { createSchelling, EMPTY, isUnhappy, schellingStats, stepSchelling } from "@/lib/simulations/schelling";
import { cooperatorShare, createSpatialGame, DEFECT, singleDefector, stepSpatialGame } from "@/lib/simulations/spatial-games";
import { countAdopters, drawThresholds, seedAdopters, stepThreshold } from "@/lib/simulations/threshold";

describe("Kuramoto", () => {
  it("order parameter is 1 for equal phases and ~0 for evenly spread phases", () => {
    expect(orderParameter([1, 1, 1]).r).toBeCloseTo(1, 12);
    expect(orderParameter(Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4)).r).toBeCloseTo(0, 12);
  });
  it("uncoupled identical oscillators keep their phase differences", () => {
    const s = createKuramoto(20, 0, mulberry32(1));
    const r0 = orderParameter(s.theta).r;
    for (let i = 0; i < 200; i++) stepKuramoto(s, 0, 0.05);
    expect(orderParameter(s.theta).r).toBeCloseTo(r0, 9);
  });
  it("strong coupling synchronises, coupling below K_c does not", () => {
    const strong = createKuramoto(200, 1, mulberry32(2));
    const weak = createKuramoto(200, 1, mulberry32(2));
    for (let i = 0; i < 2000; i++) {
      stepKuramoto(strong, 4 * criticalCoupling(1), 0.05);
      stepKuramoto(weak, 0.3 * criticalCoupling(1), 0.05);
    }
    expect(orderParameter(strong.theta).r).toBeGreaterThan(0.9);
    expect(orderParameter(weak.theta).r).toBeLessThan(0.3);
    expect(criticalCoupling(1)).toBeCloseTo(1.5958, 3);
  });
});

describe("Lotka–Volterra", () => {
  it("equilibrium is a fixed point", () => {
    const eq = lvEquilibrium(DEFAULT_LV);
    const next = lvStep(eq, DEFAULT_LV, 0.01);
    expect(next[0]).toBeCloseTo(eq[0], 10);
    expect(next[1]).toBeCloseTo(eq[1], 10);
  });
  it("conserves the Lotka–Volterra invariant and stays positive", () => {
    let s: LVState = [10, 5];
    const v0 = lvInvariant(s, DEFAULT_LV);
    for (let i = 0; i < 5000; i++) {
      s = lvStep(s, DEFAULT_LV, 0.01);
      expect(s[0]).toBeGreaterThan(0);
      expect(s[1]).toBeGreaterThan(0);
    }
    expect(Math.abs(lvInvariant(s, DEFAULT_LV) - v0)).toBeLessThan(1e-5);
  });
});

describe("Schelling", () => {
  it("conserves agents and empties", () => {
    const s = createSchelling(30, 30, 0.1, mulberry32(3));
    const count = (v: number) => s.cells.filter((c) => c === v).length;
    const before = [count(0), count(1), count(2)];
    for (let i = 0; i < 20; i++) stepSchelling(s, 0.5, mulberry32(i));
    expect([count(0), count(1), count(2)]).toEqual(before);
    expect(before[0]).toBe(90);
  });
  it("threshold 0 makes nobody unhappy and nobody moves", () => {
    const s = createSchelling(20, 20, 0.2, mulberry32(4));
    expect(stepSchelling(s, 0, mulberry32(5))).toBe(0);
    for (let i = 0; i < s.cells.length; i++) expect(isUnhappy(s, i, 0)).toBe(false);
  });
  it("a 0.4 threshold raises neighbourhood similarity well above the random level", () => {
    const s = createSchelling(40, 40, 0.1, mulberry32(6));
    const before = schellingStats(s, 0.4).similarity;
    for (let i = 0; i < 60; i++) stepSchelling(s, 0.4, mulberry32(100 + i));
    const after = schellingStats(s, 0.4);
    expect(before).toBeLessThan(0.6);
    expect(after.similarity).toBeGreaterThan(0.7);
    expect(after.unhappy).toBeLessThan(0.05);
    expect(s.cells.some((c) => c === EMPTY)).toBe(true);
  });
});

describe("Gray–Scott", () => {
  it("U = 1, V = 0 is a steady state", () => {
    const s = createGrayScott(20, 20);
    stepGrayScott(s, { ...GRAY_SCOTT_PRESETS.spots, ...DEFAULT_DIFFUSION }, 50);
    expect(meanOf(s.u)).toBe(1);
    expect(meanOf(s.v)).toBe(0);
  });
  it("a seeded square grows into a pattern with values in [0, 1]", () => {
    const s = createGrayScott(64, 64);
    seedSquare(s, 32, 32, 4);
    const v0 = meanOf(s.v);
    stepGrayScott(s, { ...GRAY_SCOTT_PRESETS.spots, ...DEFAULT_DIFFUSION }, 2000);
    expect(meanOf(s.v)).toBeGreaterThan(v0);
    for (let i = 0; i < s.u.length; i++) {
      expect(s.u[i]).toBeGreaterThanOrEqual(0);
      expect(s.u[i]).toBeLessThanOrEqual(1);
      expect(s.v[i]).toBeGreaterThanOrEqual(0);
      expect(s.v[i]).toBeLessThanOrEqual(1);
    }
  });
});

describe("Ising", () => {
  it("all-up lattice has energy −2 per site and the expected flip cost", () => {
    const s = createIsing(10, "up", mulberry32(1));
    expect(energyPerSite(s, 0)).toBe(-2);
    expect(flipDeltaE(s, 0, 0)).toBe(8);
    expect(flipDeltaE(s, 0, 0.5)).toBe(9);
  });
  it("stays ordered well below T_c and disorders well above it", () => {
    const cold = createIsing(32, "up", mulberry32(2));
    metropolis(cold, 1.0, 0, 200, mulberry32(3));
    expect(magnetisation(cold)).toBeGreaterThan(0.95);
    const hot = createIsing(32, "up", mulberry32(4));
    metropolis(hot, 5, 0, 200, mulberry32(5));
    expect(Math.abs(magnetisation(hot))).toBeLessThan(0.15);
    expect(ONSAGER_TC).toBeCloseTo(2.269, 3);
  });
  it("a positive field favours up spins at high temperature", () => {
    const s = createIsing(32, "random", mulberry32(6));
    metropolis(s, 4, 1, 200, mulberry32(7));
    expect(magnetisation(s)).toBeGreaterThan(0.1);
  });
});

describe("Sandpile", () => {
  it("a single toppling sends one grain to each neighbour", () => {
    const s = createSandpile(3, 3);
    s.grains[4] = 4;
    const a = relax(s, [4]);
    expect(a).toEqual({ size: 1, area: 1 });
    expect([...s.grains]).toEqual([0, 1, 0, 1, 0, 1, 0, 1, 0]);
  });
  it("conserves grains (added = stored + lost) and relaxes every site below 4", () => {
    const s = createSandpile(20, 20);
    const rng = mulberry32(8);
    const sizes: number[] = [];
    for (let i = 0; i < 5000; i++) sizes.push(dropGrain(s, rng).size);
    expect(s.added).toBe(5000);
    expect(totalGrains(s) + s.lost).toBe(5000);
    expect(Math.max(...s.grains)).toBeLessThan(4);
    expect(Math.max(...sizes)).toBeGreaterThan(50);
    const bins = logBinned(sizes);
    expect(bins.reduce((t, b) => t + b.count, 0)).toBe(sizes.filter((x) => x > 0).length);
  });
});

describe("Watts–Strogatz rewiring", () => {
  it("ring lattice has the textbook clustering and keeps its edge count when rewired", () => {
    const s = ringLattice(40, 2);
    expect(averageClustering(s.graph)).toBeCloseTo(0.5, 10);
    const m = edgeCount(s.graph);
    let steps = 0;
    while (rewireNext(s, 0.2, mulberry32(steps))) steps++;
    expect(steps).toBe(latticeEdgeTotal(s));
    expect(edgeCount(s.graph)).toBe(m);
    expect(s.rewired).toBeGreaterThan(0);
  });
  it("p = 0 changes nothing; p = 0.1 shortens paths far more than it lowers clustering", () => {
    const lattice = ringLattice(200, 3);
    const c0 = averageClustering(lattice.graph);
    const l0 = averagePathLength(lattice.graph).length;
    const same = ringLattice(200, 3);
    const rng0 = mulberry32(1);
    while (rewireNext(same, 0, rng0));
    expect(same.rewired).toBe(0);
    const sw = ringLattice(200, 3);
    const rng = mulberry32(9);
    while (rewireNext(sw, 0.1, rng));
    const c = averageClustering(sw.graph) / c0;
    const l = averagePathLength(sw.graph).length / l0;
    expect(c).toBeGreaterThan(0.6);
    expect(l).toBeLessThan(0.4);
  });
});

describe("Barabási–Albert growth", () => {
  it("adds m edges per node and grows hubs under preferential attachment", () => {
    const grow = (rule: "preferential" | "uniform", seed: number) => {
      const s = createGrowth(2);
      const rng = mulberry32(seed);
      while (s.graph.length < 1000) addNode(s, rule, rng);
      return s;
    };
    const pa = grow("preferential", 10);
    expect(edgeCount(pa.graph)).toBe(3 + 2 * 997);
    expect(degreeHistogram(pa.graph).reduce((t, h) => t + h.count, 0)).toBe(1000);
    let paMax = 0;
    let uniMax = 0;
    for (let seed = 0; seed < 5; seed++) {
      paMax += maxDegree(grow("preferential", seed).graph);
      uniMax += maxDegree(grow("uniform", seed).graph);
    }
    expect(paMax).toBeGreaterThan(2 * uniMax);
  });
  it("incremental layout keeps positions in the unit square", () => {
    const s = createGrowth(2);
    const rng = mulberry32(3);
    const pos = { x: [] as number[], y: [] as number[] };
    for (let i = 0; i < 40; i++) {
      addNode(s, "preferential", rng);
      relaxLayout(s.graph, pos, rng, 3);
    }
    expect(pos.x.length).toBe(43);
    expect(pos.x.every((v) => v >= 0 && v <= 1) && pos.y.every((v) => v >= 0 && v <= 1)).toBe(true);
  });
});

describe("Cascading failures (Motter–Lai)", () => {
  const path: Adjacency = [[1], [0, 2], [1, 3], [2, 4], [3]];
  it("betweenness matches a path graph", () => {
    expect([...betweenness(path, new Uint8Array(5).fill(1))]).toEqual([0, 3, 4, 3, 0]);
  });
  it("cascades only when tolerance is low", () => {
    const run = (tolerance: number) => {
      const adjacency = barabasiAlbert(120, 4, mulberry32(12));
      const s = createCascade(adjacency, tolerance);
      const hub = s.load.indexOf(Math.max(...s.load));
      triggerFailure(s, [hub]);
      let guard = 0;
      while (!s.finished && guard++ < 200) cascadeStep(s);
      expect(s.finished).toBe(true);
      return s;
    };
    const fragile = run(0.05);
    const tolerant = run(1);
    const unbreakable = run(1000);
    expect(aliveCount(unbreakable)).toBe(119);
    expect(aliveCount(fragile)).toBeLessThan(aliveCount(tolerant));
    expect(largestComponent(fragile.adjacency, fragile.alive)).toBeLessThanOrEqual(aliveCount(fragile));
  });
});

describe("Spatial Prisoner's Dilemma", () => {
  it("all cooperators stay cooperators", () => {
    const s = createSpatialGame(10, 0, mulberry32(1));
    stepSpatialGame(s, 1.9);
    expect(cooperatorShare(s)).toBe(1);
  });
  it("a lone defector dies out for b < 1 and spreads for large b", () => {
    const weak = singleDefector(21);
    stepSpatialGame(weak, 0.9);
    expect(cooperatorShare(weak)).toBe(1);
    const strong = singleDefector(21);
    stepSpatialGame(strong, 2.5);
    expect(strong.strategy.filter((v) => v === DEFECT).length).toBe(9);
  });
});

describe("NK landscapes", () => {
  it("fitness lies in [0, 1] and K = 0 has a single peak", () => {
    const land = createNK(10, 0, mulberry32(2));
    const f = allFitness(land);
    expect(Math.min(...f)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...f)).toBeLessThanOrEqual(1);
    expect(localOptima(land, f).length).toBe(1);
    expect(nkFitness(land, 5)).toBe(f[5]);
  });
  it("ruggedness grows with K", () => {
    const peaks = (k: number) => {
      const land = createNK(10, k, mulberry32(7));
      return localOptima(land, allFitness(land)).length;
    };
    expect(peaks(9)).toBeGreaterThan(peaks(2));
    expect(peaks(2)).toBeGreaterThanOrEqual(1);
  });
  it("adaptive walks climb one mutation at a time and stop at a local optimum", () => {
    const land = createNK(10, 3, mulberry32(4));
    const f = allFitness(land);
    const optima = new Set(localOptima(land, f));
    const rng = mulberry32(5);
    let g = 0;
    for (;;) {
      const next = walkStep(land, f, g, "random-uphill", rng);
      if (next === null) break;
      expect(hamming(g, next)).toBe(1);
      expect(f[next]).toBeGreaterThan(f[g]!);
      g = next;
    }
    expect(optima.has(g)).toBe(true);
  });
});

describe("Percolation", () => {
  it("p = 0 has no clusters and p = 1 spans", () => {
    const s = createPercolation(16, mulberry32(1));
    expect(spanningRoot(s)).toBe(-1);
    occupyTo(s, 1);
    expect(s.largest).toBe(256);
    expect(spanningRoot(s)).toBe(findRoot(s, 0));
  });
  it("spans almost never at p = 0.45 and almost always at p = 0.75", () => {
    let low = 0;
    let high = 0;
    for (let seed = 0; seed < 20; seed++) {
      const a = createPercolation(64, mulberry32(seed));
      occupyTo(a, 0.45);
      if (spanningRoot(a) >= 0) low++;
      occupyTo(a, 0.75);
      if (spanningRoot(a) >= 0) high++;
    }
    expect(low).toBeLessThanOrEqual(1);
    expect(high).toBeGreaterThanOrEqual(19);
  });
});

describe("Threshold adoption", () => {
  const star: Adjacency = [[1, 2, 3], [0], [0], [0]];
  it("spreads from a hub when thresholds are low and never reverts", () => {
    let a: Uint8Array = new Uint8Array([1, 0, 0, 0]);
    a = stepThreshold(a, star, new Float64Array(4).fill(0.5));
    expect([...a]).toEqual([1, 1, 1, 1]);
  });
  it("needs at least one adopting neighbour and respects thresholds above 1", () => {
    const zero = stepThreshold(new Uint8Array(4), star, new Float64Array(4));
    expect(countAdopters(zero)).toBe(0);
    const blocked = stepThreshold(new Uint8Array([1, 0, 0, 0]), star, drawThresholds(4, 1, 0, mulberry32(1)).map(() => 1.01));
    expect(countAdopters(blocked)).toBe(1);
    expect(countAdopters(seedAdopters(50, 5, mulberry32(2)))).toBe(5);
    const t = drawThresholds(500, 0.3, 0.2, mulberry32(3));
    expect(Math.min(...t)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...t)).toBeLessThanOrEqual(1);
  });
});

describe("Artificial life foragers", () => {
  it("mutation 0 copies the genome and mutation keeps traits in range", () => {
    expect(mutate({ speed: 1.3, sense: 2 }, 0, mulberry32(1))).toEqual({ speed: 1.3, sense: 2 });
    const rng = mulberry32(2);
    for (let i = 0; i < 500; i++) {
      const g = mutate({ speed: 3, sense: 0 }, 0.5, rng);
      expect(g.speed).toBeGreaterThanOrEqual(TRAIT_RANGES.speed[0]);
      expect(g.speed).toBeLessThanOrEqual(TRAIT_RANGES.speed[1]);
      expect(g.sense).toBeGreaterThanOrEqual(TRAIT_RANGES.sense[0]);
      expect(g.sense).toBeLessThanOrEqual(TRAIT_RANGES.sense[1]);
    }
    expect(metabolicCost({ speed: 1, sense: 0 })).toBeCloseTo(0.22, 12);
  });
  it("is deterministic for a seed and tracks births and deaths", () => {
    const run = () => {
      const s = createALife(60, 40, 60, mulberry32(3));
      const rng = mulberry32(4);
      for (let i = 0; i < 300; i++) stepALife(s, DEFAULT_ALIFE, rng);
      return s;
    };
    const a = run();
    const b = run();
    expect(a.agents.length).toBe(b.agents.length);
    expect(a.agents.length).toBe(60 + a.births - a.deaths);
    expect(a.births).toBeGreaterThan(0);
    expect(a.agents.every((x) => x.energy > 0 && x.x >= 0 && x.x < 60 && x.y >= 0 && x.y < 40)).toBe(true);
  });
});

describe("Minority game", () => {
  it("uses an odd number of agents and records odd attendances", () => {
    const g = createMinorityGame(100, 3, 2, mulberry32(1));
    expect(g.agents).toBe(101);
    const rng = mulberry32(2);
    for (let i = 0; i < 50; i++) expect(Math.abs(playRound(g, rng)) % 2).toBe(1);
    expect(g.round).toBe(50);
    expect(alpha(3, 101)).toBeCloseTo(8 / 101, 12);
  });
  it("coordinates better than random near α ≈ 0.3 and herds at small α", () => {
    const sigma = (memory: number, agents: number) => {
      const g = createMinorityGame(agents, memory, 2, mulberry32(memory * 31 + agents));
      const rng = mulberry32(99);
      for (let i = 0; i < 6000; i++) playRound(g, rng);
      return volatility(g.attendance.slice(2000), g.agents);
    };
    expect(sigma(5, 101)).toBeLessThan(0.6);
    expect(sigma(2, 301)).toBeGreaterThan(1.5);
    expect(sigma(12, 101)).toBeGreaterThan(0.7);
  });
});

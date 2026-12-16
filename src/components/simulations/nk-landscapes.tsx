"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Mountain } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { allFitness, argmax, createNK, hamming, localOptima, walkStep, type WalkRule } from "@/lib/simulations/nk";
import { mulberry32, type Rng } from "@/lib/simulations/rng";
import { pushLimited, SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, randomSeed, useCanvasSize, useFixedRateLoop, useMutableSim, useRunState } from "./use-simulation";

const WALK_LIMIT = 200;

function makeLandscape(n: number, k: number, seed: number) {
  const land = createNK(n, k, mulberry32(seed));
  const fitness = allFitness(land);
  const optima = localOptima(land, fitness);
  const best = argmax(fitness);
  const jitter = new Float32Array(fitness.length);
  const jr = mulberry32(seed + 1);
  for (let i = 0; i < jitter.length; i++) jitter[i] = jr() - 0.5;
  return { land, fitness, optima, best, jitter, seed };
}
type Landscape = ReturnType<typeof makeLandscape>;

interface Walker {
  rng: Rng;
  path: number[];
  steps: number;
  walks: { walk: number; fitness: number }[];
}

function makeWalker(land: Landscape, seed: number): Walker {
  const rng = mulberry32(seed);
  return { rng, path: [Math.floor(rng() * land.fitness.length)], steps: 0, walks: [] };
}

export default function NKLandscapes() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [n, setN] = useState(12);
  const [k, setK] = useState(2);
  const [seed, setSeed] = useState(1993);
  const [rule, setRule] = useState<WalkRule>("random-uphill");
  const [speed, setSpeed] = useState(6);
  const landscape = useMemo(() => makeLandscape(n, k, seed), [n, k, seed]);
  const { get, view, publish, replace } = useMutableSim(
    () => makeWalker(makeLandscape(12, 2, 1993), 7),
    (w) => ({ steps: w.steps, current: w.path[w.path.length - 1]!, walks: w.walks, pathLength: w.path.length }),
  );
  const [running, setRunning] = useRunState(true);
  const size = useCanvasSize(canvasRef);

  const advance = () => {
    const w = get();
    const g = w.path[w.path.length - 1]!;
    const next = walkStep(landscape.land, landscape.fitness, g, rule, w.rng);
    if (next === null) {
      w.walks = pushLimited(w.walks, { walk: (w.walks[w.walks.length - 1]?.walk ?? 0) + 1, fitness: landscape.fitness[g]! }, WALK_LIMIT);
      w.path = [Math.floor(w.rng() * landscape.fitness.length)];
    } else {
      w.path.push(next);
    }
    w.steps++;
    publish();
  };
  useFixedRateLoop(advance, speed, running, 2);

  useEffect(() => {
    const w = get();
    const ctx = context2d(canvasRef.current);
    const { width: cw, height: ch } = size;
    if (!ctx || cw === 0) return;
    const { fitness, best, optima, jitter, land } = landscape;
    let fMin = Infinity;
    let fMax = -Infinity;
    for (let i = 0; i < fitness.length; i++) {
      fMin = Math.min(fMin, fitness[i]!);
      fMax = Math.max(fMax, fitness[i]!);
    }
    const pad = { l: 40, r: 12, t: 24, b: 30 };
    const XD = (d: number) => pad.l + ((d + 0.5) / (land.n + 1)) * (cw - pad.l - pad.r);
    const X = (g: number) => XD(hamming(g, best) + jitter[g]! * 0.7);
    const Y = (f: number) => ch - pad.b - ((f - fMin) / Math.max(fMax - fMin, 1e-9)) * (ch - pad.t - pad.b);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillText("fitness ↑", 4, 12);
    ctx.fillText(fMax.toFixed(2), 4, Y(fMax) + 10);
    ctx.fillText(fMin.toFixed(2), 4, Y(fMin));
    for (let d = 0; d <= land.n; d++) ctx.fillText(String(d), XD(d) - 3, ch - pad.b + 12);
    ctx.fillText("mutations away from the global peak →", pad.l, ch - 4);
    ctx.fillStyle = COLORS.line;
    for (let g = 0; g < fitness.length; g++) ctx.fillRect(X(g) - 0.75, Y(fitness[g]!) - 0.75, 1.5, 1.5);
    ctx.strokeStyle = COLORS.accent2;
    ctx.lineWidth = 1;
    for (const o of optima) {
      ctx.beginPath();
      ctx.arc(X(o), Y(fitness[o]!), 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    w.path.forEach((g, i) => (i === 0 ? ctx.moveTo(X(g), Y(fitness[g]!)) : ctx.lineTo(X(g), Y(fitness[g]!))));
    ctx.stroke();
    const cur = w.path[w.path.length - 1]!;
    ctx.fillStyle = COLORS.warn;
    ctx.beginPath();
    ctx.arc(X(cur), Y(fitness[cur]!), 5, 0, Math.PI * 2);
    ctx.fill();
  });

  const restartWalks = () => replace(makeWalker(landscape, randomSeed()));
  const newLandscape = (nextN = n, nextK = k, nextSeed = seed) => {
    setN(nextN);
    setK(Math.min(nextK, nextN - 1));
    setSeed(nextSeed);
    replace(makeWalker(makeLandscape(nextN, Math.min(nextK, nextN - 1), nextSeed), nextSeed + 3));
  };

  const currentFitness = landscape.fitness[view.current] ?? 0;
  const globalMax = landscape.fitness[landscape.best]!;
  const meanFinal = view.walks.length ? view.walks.reduce((s, w) => s + w.fitness, 0) / view.walks.length : null;
  const reachedGlobal = view.walks.filter((w) => w.fitness === globalMax).length;

  return (
    <SimulationFrame
      slug="nk-landscapes"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`All ${landscape.fitness.length} genotypes of an NK landscape with N = ${n} and K = ${k}, plotted by fitness against distance from the global peak. ${landscape.optima.length} local optima. The current walk is at fitness ${currentFitness.toFixed(3)}.`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] sm:aspect-[16/10]`}
          />
          <SwatchLegend
            items={[
              { label: "Genotype", color: COLORS.line, shape: "square" },
              { label: "Local optimum (ring)", color: COLORS.accent2 },
              { label: "Current adaptive walk", color: COLORS.accent, shape: "line" },
              { label: "Current genotype", color: COLORS.warn },
            ]}
          />
          <StatRow>
            <Stat label="Mutations taken" value={<span>Step {view.steps}</span>} testId="sim-counter" />
            <Stat label="Local optima" value={landscape.optima.length} color={COLORS.accent2} testId="sim-optima" />
            <Stat label="Current fitness" value={currentFitness.toFixed(3)} color={COLORS.warn} />
            <Stat label="Global maximum" value={globalMax.toFixed(3)} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused after ${view.steps} mutations; ${view.walks.length} walks finished`} />
          <p className="text-xs text-muted">
            {view.walks.length} walks finished
            {meanFinal !== null ? `; mean final fitness ${meanFinal.toFixed(3)}, ${reachedGlobal} reached the global peak` : ""}. A walk that reaches a local optimum is recorded and a new walk
            starts from a random genotype. Horizontal positions are jittered within each distance so points do not overlap.
          </p>
          <SeriesChart
            title="Fitness at the end of each walk"
            label="Line chart of the fitness of the local optimum reached by each completed adaptive walk, with the global maximum marked."
            data={view.walks}
            xKey="walk"
            xLabel="Walk"
            series={[{ key: "fitness", name: "Final fitness", color: COLORS.accent }]}
            referenceY={{ value: globalMax, label: "global max" }}
            yDomain={["auto", "auto"]}
            yFormat={(v) => v.toFixed(2)}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={advance} onReset={restartWalks} />
            <Slider label="Speed" value={speed} min={1} max={40} onChange={setSpeed} format={(v) => `${v} steps/s`} />
            <Select label="Walk rule" value={rule} onChange={(e) => setRule(e.target.value as WalkRule)}>
              <option value="random-uphill">Random fitter neighbour</option>
              <option value="steepest">Fittest neighbour (steepest ascent)</option>
            </Select>
          </ControlGroup>
          <ControlGroup title="Landscape">
            <Slider label="Loci N" value={n} min={6} max={14} onChange={(v) => newLandscape(v, k)} hint={`${2 ** n} genotypes, all evaluated.`} />
            <Slider label="Epistasis K" value={k} min={0} max={n - 1} onChange={(v) => newLandscape(n, v)} hint="Each locus's contribution depends on itself and K neighbouring loci." />
            <Button size="sm" data-testid="sim-random" onClick={() => newLandscape(n, k, randomSeed())}>
              <Mountain aria-hidden /> New landscape
            </Button>
          </ControlGroup>
        </>
      }
    />
  );
}

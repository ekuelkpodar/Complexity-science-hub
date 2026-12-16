"use client";

import { useEffect, useRef, useState } from "react";
import { createALife, DEFAULT_ALIFE, foodCount, metabolicCost, stepALife, TRAIT_RANGES, traitMeans, type ALifeState } from "@/lib/simulations/alife";
import { mulberry32, type Rng } from "@/lib/simulations/rng";
import { pushLimited, SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, mix, randomSeed, rgb, useCanvasSize, useFixedRateLoop, useMutableSim, useRunState } from "./use-simulation";

const W = 100;
const H = 64;
const SAMPLE_EVERY = 10;
const HISTORY_LIMIT = 400;
const SLOW = rgb(COLORS.accent2);
const FAST = rgb(COLORS.infected);

interface Sim {
  world: ALifeState;
  rng: Rng;
  history: { step: number; population: number; food: number; speed: number; sense: number }[];
}

function snapshotPoint(world: ALifeState) {
  const t = traitMeans(world);
  return { step: world.step, population: world.agents.length, food: foodCount(world), speed: Number(t.speed.toFixed(3)), sense: Number(t.sense.toFixed(3)) };
}

function makeSim(agents: number, seed: number): Sim {
  const world = createALife(W, H, agents, mulberry32(seed));
  return { world, rng: mulberry32(seed + 1), history: [snapshotPoint(world)] };
}

export default function ArtificialLife() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [regrowth, setRegrowth] = useState(DEFAULT_ALIFE.regrowth);
  const [mutation, setMutation] = useState(DEFAULT_ALIFE.mutation);
  const [speed, setSpeed] = useState(30);
  const { get, view, publish, replace } = useMutableSim(
    () => makeSim(80, 1986),
    (s) => ({ step: s.world.step, population: s.world.agents.length, births: s.world.births, deaths: s.world.deaths, history: s.history, means: traitMeans(s.world) }),
  );
  const [running, setRunning] = useRunState(true);
  const size = useCanvasSize(canvasRef);
  const extinct = view.population === 0;

  const advance = () => {
    const sim = get();
    if (sim.world.agents.length === 0) {
      setRunning(false);
      return;
    }
    stepALife(sim.world, { ...DEFAULT_ALIFE, regrowth, mutation }, sim.rng);
    if (sim.world.step % SAMPLE_EVERY === 0 || sim.world.agents.length === 0) sim.history = pushLimited(sim.history, snapshotPoint(sim.world), HISTORY_LIMIT);
    publish();
  };
  useFixedRateLoop(advance, speed, running, 3);

  useEffect(() => {
    const { world } = get();
    const ctx = context2d(canvasRef.current);
    const { width: cw, height: ch } = size;
    if (!ctx || cw === 0) return;
    const sx = cw / W;
    const sy = ch / H;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "#2F4A38";
    for (let i = 0; i < world.food.length; i++) {
      if (!world.food[i]) continue;
      const x = i % W;
      ctx.fillRect(x * sx, ((i - x) / W) * sy, Math.max(sx - 0.5, 1), Math.max(sy - 0.5, 1));
    }
    const [s0, s1] = TRAIT_RANGES.speed;
    for (const a of world.agents) {
      const c = mix(SLOW, FAST, (a.speed - s0) / (s1 - s0));
      ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      ctx.beginPath();
      ctx.arc(a.x * sx, a.y * sy, 1.5 + 1.2 * Math.sqrt(a.sense), 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const means = view.means;
  const cost = metabolicCost({ speed: means.speed, sense: means.sense });

  return (
    <SimulationFrame
      slug="artificial-life"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`World of ${W} by ${H} cells at step ${view.step} with ${view.population} foragers and patches of food. Mean speed ${means.speed.toFixed(2)}, mean sensing radius ${means.sense.toFixed(2)}.`}
            className={`${canvasClass} aspect-[100/64]`}
          />
          <SwatchLegend
            items={[
              { label: "Food", color: "#2F4A38", shape: "square" },
              { label: "Slow forager", color: COLORS.accent2 },
              { label: "Fast forager", color: COLORS.infected },
              { label: "Larger dot = longer sensing radius", color: COLORS.muted },
            ]}
          />
          <StatRow>
            <Stat label="Time step" value={<span>Step {view.step}</span>} testId="sim-counter" />
            <Stat label="Population" value={view.population} color={COLORS.accent} testId="sim-population" />
            <Stat label="Mean speed" value={means.speed.toFixed(2)} color={COLORS.infected} />
            <Stat label="Mean sensing" value={means.sense.toFixed(2)} color={COLORS.warn} />
          </StatRow>
          <RunStatus running={running} pausedText={`${extinct ? "Population extinct" : "Paused"} at step ${view.step} with ${view.population} foragers`} />
          <p className="text-xs text-muted">
            {extinct
              ? "Every forager has starved. Reset to start again, perhaps with faster food regrowth."
              : `${view.births} births and ${view.deaths} deaths so far; mean generation ${means.generation.toFixed(1)}. A forager with the average traits pays ${cost.toFixed(2)} energy per step.`}
          </p>
          <div className="grid gap-4 [&>*]:min-w-0 md:grid-cols-2">
            <SeriesChart
              title="Population and food"
              label="Line chart of the number of foragers and food items over time."
              data={view.history}
              xKey="step"
              series={[
                { key: "population", name: "Foragers", color: COLORS.accent },
                { key: "food", name: "Food items", color: "#6E9B78" },
              ]}
              yDomain={[0, "auto"]}
            />
            <SeriesChart
              title="Mean heritable traits"
              label="Line chart of the population's mean speed and mean sensing radius over time."
              data={view.history}
              xKey="step"
              series={[
                { key: "speed", name: "Speed", color: COLORS.infected },
                { key: "sense", name: "Sensing radius", color: COLORS.warn },
              ]}
              yDomain={[0, TRAIT_RANGES.sense[1]]}
            />
          </div>
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={advance} onReset={() => replace(makeSim(80, randomSeed()))} startDisabled={extinct} />
            <Slider label="Speed" value={speed} min={5} max={120} step={5} onChange={setSpeed} format={(v) => `${v} steps/s`} />
            <p className="text-xs text-muted">Reset places 80 foragers with random traits in a new world.</p>
          </ControlGroup>
          <ControlGroup title="Environment">
            <Slider
              label="Food regrowth"
              value={regrowth}
              min={0.001}
              max={0.02}
              step={0.0005}
              onChange={setRegrowth}
              format={(v) => v.toFixed(4)}
              hint="Probability per step that an empty cell grows food. Scarcer food tends to favour faster foragers with longer sensing."
            />
          </ControlGroup>
          <ControlGroup title="Inheritance">
            <Slider
              label="Mutation size"
              value={mutation}
              min={0}
              max={0.2}
              step={0.005}
              onChange={setMutation}
              format={(v) => `${(v * 100).toFixed(1)}%`}
              hint="Standard deviation of trait changes in offspring, as a share of each trait's range. At 0 offspring are exact copies."
            />
          </ControlGroup>
        </>
      }
    />
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { mulberry32 } from "@/lib/simulations/rng";
import { createSchelling, EMPTY, GROUP_A, isUnhappy, schellingStats, stepSchelling, type SchellingState } from "@/lib/simulations/schelling";
import { pushLimited, SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, paintGrid, randomSeed, rgb, setPixel, useCanvasSize, useFixedRateLoop, useMutableSim, useRunState } from "./use-simulation";

const COLS = 64;
const ROWS = 40;
const HISTORY_LIMIT = 300;
const A = rgb(COLORS.accent2);
const B = rgb(COLORS.warn);
const A_UNHAPPY = rgb("#3F6468");
const B_UNHAPPY = rgb("#74613C");
const EMPTY_RGB = rgb(COLORS.bg);

interface Sim {
  grid: SchellingState;
  seed: number;
  round: number;
  lastMoves: number;
  history: { round: number; similarity: number; unhappy: number }[];
}

function makeSim(vacancy: number, threshold: number, seed: number): Sim {
  const grid = createSchelling(COLS, ROWS, vacancy, mulberry32(seed));
  const s = schellingStats(grid, threshold);
  return { grid, seed, round: 0, lastMoves: -1, history: [{ round: 0, similarity: s.similarity, unhappy: s.unhappy }] };
}

export default function Schelling() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scratch = useRef<HTMLCanvasElement | null>(null);
  const [threshold, setThreshold] = useState(0.4);
  const [vacancy, setVacancy] = useState(0.1);
  const [speed, setSpeed] = useState(4);
  const { get, view, publish, replace } = useMutableSim(
    () => makeSim(0.1, 0.4, 1971),
    (s) => ({ round: s.round, lastMoves: s.lastMoves, history: s.history, seed: s.seed }),
  );
  const [running, setRunning] = useRunState(false);
  const size = useCanvasSize(canvasRef);
  const stats = view.history[view.history.length - 1]!;
  const settled = view.lastMoves === 0;

  const advance = () => {
    const sim = get();
    const moves = stepSchelling(sim.grid, threshold, mulberry32(sim.seed ^ Math.imul(sim.round + 1, 0x9e3779b1)));
    sim.round++;
    sim.lastMoves = moves;
    const s = schellingStats(sim.grid, threshold);
    sim.history = pushLimited(sim.history, { round: sim.round, similarity: s.similarity, unhappy: s.unhappy }, HISTORY_LIMIT);
    if (moves === 0) setRunning(false);
    publish();
  };
  useFixedRateLoop(advance, speed, running, 1);

  useEffect(() => {
    const sim = get();
    const ctx = context2d(canvasRef.current);
    if (!ctx || size.width === 0) return;
    paintGrid(ctx, size, COLS, ROWS, scratch, (data) => {
      for (let i = 0; i < sim.grid.cells.length; i++) {
        const c = sim.grid.cells[i];
        if (c === EMPTY) setPixel(data, i, EMPTY_RGB);
        else if (isUnhappy(sim.grid, i, threshold)) setPixel(data, i, c === GROUP_A ? A_UNHAPPY : B_UNHAPPY);
        else setPixel(data, i, c === GROUP_A ? A : B);
      }
    });
  });

  const rebuild = (v: number, seed = view.seed) => replace(makeSim(v, threshold, seed));
  const changeThreshold = (t: number) => {
    setThreshold(t);
    const sim = get();
    const s = schellingStats(sim.grid, t);
    sim.history = [...sim.history.slice(0, -1), { round: sim.round, similarity: s.similarity, unhappy: s.unhappy }];
    sim.lastMoves = -1;
    publish();
  };

  return (
    <SimulationFrame
      slug="schelling-segregation"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Grid of ${COLS} by ${ROWS} cells with two groups of agents and ${Math.round(vacancy * 100)}% empty cells, round ${view.round}. Mean share of like neighbours ${(stats.similarity * 100).toFixed(0)}%, unhappy agents ${(stats.unhappy * 100).toFixed(1)}%.`}
            className={`${canvasClass} aspect-[8/5]`}
          />
          <SwatchLegend
            items={[
              { label: "Group A (content)", color: COLORS.accent2, shape: "square" },
              { label: "Group B (content)", color: COLORS.warn, shape: "square" },
              { label: "Unhappy agents are drawn darker", color: "#3F6468", shape: "square" },
              { label: "Empty", color: COLORS.bg, shape: "square" },
            ]}
          />
          <StatRow>
            <Stat label="Round" value={<span>Round {view.round}</span>} testId="sim-counter" />
            <Stat label="Like neighbours" value={`${(stats.similarity * 100).toFixed(1)}%`} color={COLORS.accent} />
            <Stat label="Unhappy" value={`${(stats.unhappy * 100).toFixed(1)}%`} color={COLORS.infected} />
            <Stat label="Moves last round" value={view.lastMoves < 0 ? "—" : view.lastMoves} />
          </StatRow>
          <RunStatus running={running} pausedText={`${settled ? "Settled: no agent wants to move" : "Paused"} at round ${view.round}`} />
          {settled ? <p className="text-xs text-muted">Every agent is content, so the pattern no longer changes. Raise the threshold or reshuffle to continue.</p> : null}
          <SeriesChart
            title="Segregation over time"
            label="Line chart of the mean share of like neighbours and the share of unhappy agents per round."
            data={view.history}
            xKey="round"
            xLabel="Round"
            series={[
              { key: "similarity", name: "Like neighbours", color: COLORS.accent },
              { key: "unhappy", name: "Unhappy", color: COLORS.infected },
            ]}
            yDomain={[0, 1]}
            yFormat={(v) => `${Math.round(v * 100)}%`}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={advance} onReset={() => rebuild(vacancy)} startDisabled={settled} />
            <Slider label="Speed" value={speed} min={1} max={20} onChange={setSpeed} format={(v) => `${v} rounds/s`} />
          </ControlGroup>
          <ControlGroup title="Preference">
            <Slider
              label="Similarity threshold"
              value={threshold}
              min={0}
              max={1}
              step={0.01}
              onChange={changeThreshold}
              format={(v) => `${Math.round(v * 100)}%`}
              hint="An agent moves when fewer than this share of its occupied neighbours belong to its own group."
            />
          </ControlGroup>
          <ControlGroup title="Population">
            <Slider label="Empty cells" value={vacancy} min={0.02} max={0.5} step={0.01} onChange={(v) => { setVacancy(v); rebuild(v); }} format={(v) => `${Math.round(v * 100)}%`} />
            <Button size="sm" data-testid="sim-random" onClick={() => rebuild(vacancy, randomSeed())}>
              <Shuffle aria-hidden /> Reshuffle
            </Button>
          </ControlGroup>
        </>
      }
    />
  );
}

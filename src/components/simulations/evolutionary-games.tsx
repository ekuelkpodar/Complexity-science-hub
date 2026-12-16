"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { mulberry32 } from "@/lib/simulations/rng";
import { COOPERATE, cooperatorShare, createSpatialGame, singleDefector, stepSpatialGame, type SpatialGameState } from "@/lib/simulations/spatial-games";
import { pushLimited, SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, paintGrid, randomSeed, rgb, setPixel, useCanvasSize, useFixedRateLoop, useMutableSim, useRunState } from "./use-simulation";

const L = 79;
const HISTORY_LIMIT = 300;
const C_STAY = rgb(COLORS.accent2);
const D_STAY = rgb(COLORS.infected);
const C_TO_D = rgb(COLORS.warn);
const D_TO_C = rgb(COLORS.accent);

type Start = "random" | "single";

interface Sim {
  game: SpatialGameState;
  round: number;
  history: { round: number; cooperators: number }[];
}

function makeSim(start: Start, defectors: number, seed: number): Sim {
  const game = start === "single" ? singleDefector(L) : createSpatialGame(L, defectors, mulberry32(seed));
  return { game, round: 0, history: [{ round: 0, cooperators: cooperatorShare(game) }] };
}

export default function EvolutionaryGames() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scratch = useRef<HTMLCanvasElement | null>(null);
  const [b, setB] = useState(1.85);
  const [defectors, setDefectors] = useState(0.1);
  const [speed, setSpeed] = useState(6);
  const [start, setStart] = useState<Start>("random");
  const { get, view, publish, replace } = useMutableSim(() => makeSim("random", 0.1, 1992), (s) => ({ round: s.round, history: s.history }));
  const [running, setRunning] = useRunState(true);
  const size = useCanvasSize(canvasRef);
  const share = view.history[view.history.length - 1]!.cooperators;

  const advance = () => {
    const sim = get();
    stepSpatialGame(sim.game, b);
    sim.round++;
    sim.history = pushLimited(sim.history, { round: sim.round, cooperators: cooperatorShare(sim.game) }, HISTORY_LIMIT);
    publish();
  };
  useFixedRateLoop(advance, speed, running, 1);

  useEffect(() => {
    const { game } = get();
    const ctx = context2d(canvasRef.current);
    if (!ctx || size.width === 0) return;
    paintGrid(ctx, size, L, L, scratch, (data) => {
      for (let i = 0; i < game.strategy.length; i++) {
        const now = game.strategy[i] === COOPERATE;
        const before = game.previous[i] === COOPERATE;
        setPixel(data, i, now ? (before ? C_STAY : D_TO_C) : before ? C_TO_D : D_STAY);
      }
    });
  });

  const restart = (mode: Start, share = defectors, seed = randomSeed()) => {
    setStart(mode);
    replace(makeSim(mode, share, seed));
  };

  return (
    <SimulationFrame
      slug="evolutionary-games"
      stage={
        <>
          <div className="mx-auto w-full max-w-[min(100%,70vh)]">
            <canvas
              ref={canvasRef}
              data-testid="sim-canvas"
              role="img"
              aria-label={`${L} by ${L} lattice of cooperators and defectors at round ${view.round}, temptation b = ${b.toFixed(2)}. Cooperators make up ${(share * 100).toFixed(1)}%.`}
              className={`${canvasClass} aspect-square`}
            />
          </div>
          <SwatchLegend
            items={[
              { label: "Cooperator (was cooperator)", color: COLORS.accent2, shape: "square" },
              { label: "Defector (was defector)", color: COLORS.infected, shape: "square" },
              { label: "New defector", color: COLORS.warn, shape: "square" },
              { label: "New cooperator", color: COLORS.accent, shape: "square" },
            ]}
          />
          <StatRow>
            <Stat label="Round" value={<span>Round {view.round}</span>} testId="sim-counter" />
            <Stat label="Cooperators" value={`${(share * 100).toFixed(1)}%`} color={COLORS.accent2} testId="sim-cooperators" />
            <Stat label="Temptation b" value={b.toFixed(2)} />
            <Stat label="Start" value={start === "single" ? "One defector" : `${Math.round(defectors * 100)}% D`} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused at round ${view.round}; ${(share * 100).toFixed(1)}% cooperators`} />
          <SeriesChart
            title="Share of cooperators"
            label="Line chart of the share of cooperators per round."
            data={view.history}
            xKey="round"
            xLabel="Round"
            series={[{ key: "cooperators", name: "Cooperators", color: COLORS.accent2 }]}
            yDomain={[0, 1]}
            yFormat={(v) => `${Math.round(v * 100)}%`}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={advance} onReset={() => restart(start, defectors, 1992)} />
            <Slider label="Speed" value={speed} min={1} max={30} onChange={setSpeed} format={(v) => `${v} rounds/s`} />
          </ControlGroup>
          <ControlGroup title="Payoffs">
            <Slider
              label="Temptation to defect b"
              value={b}
              min={1}
              max={2.5}
              step={0.01}
              onChange={setB}
              format={(v) => v.toFixed(2)}
              hint="Payoff to a defector against a cooperator. Mutual cooperation pays 1; every other outcome pays 0."
            />
          </ControlGroup>
          <ControlGroup title="Initial state">
            <Slider label="Initial defectors" value={defectors} min={0.01} max={0.9} step={0.01} onChange={(v) => { setDefectors(v); restart("random", v); }} format={(v) => `${Math.round(v * 100)}%`} />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" data-testid="sim-random" onClick={() => restart("random")}>
                Random lattice
              </Button>
              <Button size="sm" onClick={() => restart("single")}>
                One defector
              </Button>
            </div>
            <p className="text-xs text-muted">With one defector in the centre and 1.8 &lt; b &lt; 2, the rules grow a symmetric, ever-changing pattern.</p>
          </ControlGroup>
        </>
      }
    />
  );
}

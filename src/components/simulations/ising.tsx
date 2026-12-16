"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { createIsing, energyPerSite, magnetisation, metropolis, ONSAGER_TC, type IsingState } from "@/lib/simulations/ising";
import { mulberry32, type Rng } from "@/lib/simulations/rng";
import { pushLimited, SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, paintGrid, rgb, setPixel, useCanvasSize, useFixedRateLoop, useMutableSim, useRunState } from "./use-simulation";

const L = 80;
const HISTORY_LIMIT = 400;
const UP = rgb(COLORS.accent);
const DOWN = rgb(COLORS.panel);

interface Sim {
  lattice: IsingState;
  rng: Rng;
  sweep: number;
  history: { sweep: number; m: number; e: number }[];
}

function makeSim(init: "up" | "random", field: number, seed: number): Sim {
  const rng = mulberry32(seed);
  const lattice = createIsing(L, init, rng);
  return { lattice, rng, sweep: 0, history: [{ sweep: 0, m: magnetisation(lattice), e: energyPerSite(lattice, field) }] };
}

export default function Ising() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scratch = useRef<HTMLCanvasElement | null>(null);
  const [temperature, setTemperature] = useState(2.0);
  const [field, setField] = useState(0);
  const [speed, setSpeed] = useState(15);
  const [init, setInit] = useState<"up" | "random">("random");
  const { get, view, publish, replace } = useMutableSim(() => makeSim("random", 0, 1925), (s) => ({ sweep: s.sweep, history: s.history }));
  const [running, setRunning] = useRunState(true);
  const size = useCanvasSize(canvasRef);

  const advance = () => {
    const sim = get();
    metropolis(sim.lattice, temperature, field, 1, sim.rng);
    sim.sweep++;
    sim.history = pushLimited(sim.history, { sweep: sim.sweep, m: magnetisation(sim.lattice), e: energyPerSite(sim.lattice, field) }, HISTORY_LIMIT);
    publish();
  };
  useFixedRateLoop(advance, speed, running, 2);

  useEffect(() => {
    const sim = get();
    const ctx = context2d(canvasRef.current);
    if (!ctx || size.width === 0) return;
    paintGrid(ctx, size, L, L, scratch, (data) => {
      for (let i = 0; i < sim.lattice.spins.length; i++) setPixel(data, i, sim.lattice.spins[i] === 1 ? UP : DOWN);
    });
  });

  const latest = view.history[view.history.length - 1]!;
  const restart = (mode: "up" | "random") => {
    setInit(mode);
    replace(makeSim(mode, field, 1925 + view.sweep));
  };

  return (
    <SimulationFrame
      slug="ising-model"
      stage={
        <>
          <div className="mx-auto w-full max-w-[min(100%,70vh)]">
            <canvas
              ref={canvasRef}
              data-testid="sim-canvas"
              role="img"
              aria-label={`${L} by ${L} lattice of spins at temperature ${temperature.toFixed(2)} after ${view.sweep} sweeps. Magnetisation ${latest.m.toFixed(2)}.`}
              className={`${canvasClass} aspect-square`}
            />
          </div>
          <SwatchLegend
            items={[
              { label: "Spin up (+1)", color: COLORS.accent, shape: "square" },
              { label: "Spin down (−1)", color: COLORS.panel, shape: "square" },
            ]}
          />
          <StatRow>
            <Stat label="Sweeps" value={<span>Sweep {view.sweep}</span>} testId="sim-counter" />
            <Stat label="Magnetisation m" value={latest.m.toFixed(3)} color={COLORS.accent} testId="sim-magnetisation" />
            <Stat label="Energy / site" value={latest.e.toFixed(3)} color={COLORS.warn} />
            <Stat label="T / T_c" value={(temperature / ONSAGER_TC).toFixed(2)} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused after ${view.sweep} sweeps; magnetisation ${latest.m.toFixed(2)}`} />
          <SeriesChart
            title="Magnetisation and energy per site"
            label="Line chart of magnetisation and energy per site against Monte Carlo sweeps."
            data={view.history}
            xKey="sweep"
            xLabel="Sweep"
            series={[
              { key: "m", name: "Magnetisation", color: COLORS.accent },
              { key: "e", name: "Energy / site", color: COLORS.warn },
            ]}
            yDomain={[-2.2, 1]}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={advance} onReset={() => restart(init)} />
            <Slider label="Speed" value={speed} min={1} max={60} onChange={setSpeed} format={(v) => `${v} sweeps/s`} />
          </ControlGroup>
          <ControlGroup title="Heat bath">
            <Slider
              label="Temperature T"
              value={temperature}
              min={0.5}
              max={5}
              step={0.01}
              onChange={setTemperature}
              format={(v) => v.toFixed(2)}
              hint={`Onsager's exact critical temperature for the infinite lattice is T_c ≈ ${ONSAGER_TC.toFixed(3)}.`}
            />
            <Button size="sm" onClick={() => setTemperature(Number(ONSAGER_TC.toFixed(2)))}>
              Set T to T_c
            </Button>
            <Slider label="External field h" value={field} min={-1} max={1} step={0.01} onChange={setField} format={(v) => v.toFixed(2)} />
          </ControlGroup>
          <ControlGroup title="Initial state">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" data-testid="sim-random" onClick={() => restart("random")} aria-pressed={init === "random"}>
                Random spins
              </Button>
              <Button size="sm" onClick={() => restart("up")} aria-pressed={init === "up"}>
                All up
              </Button>
            </div>
            <p className="text-xs text-muted">Below T_c a random start coarsens into growing domains; above it the lattice stays disordered.</p>
          </ControlGroup>
        </>
      }
    />
  );
}

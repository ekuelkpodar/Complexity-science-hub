"use client";

import { useEffect, useRef, useState } from "react";
import { Select } from "@/components/ui/input";
import { mulberry32, type Rng } from "@/lib/simulations/rng";
import { createSandpile, dropGrain, logBinned, totalGrains, type SandpileState } from "@/lib/simulations/sandpile";
import { SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, paintGrid, rgb, setPixel, useAnimationLoop, useCanvasSize, useMutableSim, useRunState } from "./use-simulation";

const COLS = 80;
const ROWS = 50;
const SIZE_LIMIT = 20000;
const HEIGHT_COLORS = [rgb(COLORS.bg), rgb("#24414A"), rgb(COLORS.accent2), rgb(COLORS.accent)];
const TOPPLED = rgb(COLORS.infected);

type DropSite = "random" | "centre";

interface Sim {
  pile: SandpileState;
  rng: Rng;
  sizes: number[];
  largest: number;
  last: number;
  toppled: Uint8Array;
}

function makeSim(prefill: boolean, seed: number): Sim {
  const pile = createSandpile(COLS, ROWS);
  const rng = mulberry32(seed);
  if (prefill) for (let i = 0; i < pile.grains.length; i++) pile.grains[i] = Math.floor(rng() * 4);
  return { pile, rng, sizes: [], largest: 0, last: 0, toppled: new Uint8Array(COLS * ROWS) };
}

export default function Sandpile() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scratch = useRef<HTMLCanvasElement | null>(null);
  const carry = useRef(0);
  const [rate, setRate] = useState(60);
  const [site, setSite] = useState<DropSite>("random");
  const { get, view, publish, replace } = useMutableSim(
    () => makeSim(true, 1987),
    (s) => ({ added: s.pile.added, lost: s.pile.lost, last: s.last, largest: s.largest, avalanches: s.sizes.length, density: totalGrains(s.pile) / (COLS * ROWS) }),
  );
  const [bins, setBins] = useState<ReturnType<typeof logBinned>>([]);
  const [running, setRunning] = useRunState(true);
  const size = useCanvasSize(canvasRef);

  const drop = (count: number) => {
    const sim = get();
    sim.toppled.fill(0);
    const centre = Math.floor(ROWS / 2) * COLS + Math.floor(COLS / 2);
    for (let k = 0; k < count; k++) {
      const a = dropGrain(sim.pile, sim.rng, site === "centre" ? centre : undefined, sim.toppled);
      sim.last = a.size;
      sim.largest = Math.max(sim.largest, a.size);
      if (a.size > 0) {
        sim.sizes.push(a.size);
        if (sim.sizes.length > SIZE_LIMIT) sim.sizes.splice(0, sim.sizes.length - SIZE_LIMIT);
      }
    }
    publish();
    if (sim.pile.added % 50 < count || !running) setBins(logBinned(sim.sizes));
  };

  useAnimationLoop((dt) => {
    carry.current += (rate * dt) / 1000;
    const n = Math.floor(carry.current);
    if (n < 1) return;
    carry.current -= n;
    drop(Math.min(n, 400));
  }, running);

  useEffect(() => {
    const sim = get();
    const ctx = context2d(canvasRef.current);
    if (!ctx || size.width === 0) return;
    paintGrid(ctx, size, COLS, ROWS, scratch, (data) => {
      for (let i = 0; i < sim.pile.grains.length; i++) setPixel(data, i, sim.toppled[i] ? TOPPLED : HEIGHT_COLORS[sim.pile.grains[i]!]!);
    });
  });

  const reset = (prefill: boolean) => {
    replace(makeSim(prefill, 1987 + view.added));
    setBins([]);
  };

  return (
    <SimulationFrame
      slug="sandpile"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Sandpile of ${COLS} by ${ROWS} sites after ${view.added} grains. Mean height ${view.density.toFixed(2)} grains per site; last avalanche ${view.last} topplings, largest ${view.largest}.`}
            className={`${canvasClass} aspect-[8/5]`}
          />
          <SwatchLegend
            items={[
              { label: "0 grains", color: COLORS.bg, shape: "square" },
              { label: "1", color: "#24414A", shape: "square" },
              { label: "2", color: COLORS.accent2, shape: "square" },
              { label: "3 (next grain topples)", color: COLORS.accent, shape: "square" },
              { label: "Toppled in the latest frame", color: COLORS.infected, shape: "square" },
            ]}
          />
          <StatRow>
            <Stat label="Grains dropped" value={<span>Grains {view.added}</span>} testId="sim-counter" />
            <Stat label="Mean height" value={view.density.toFixed(3)} color={COLORS.accent2} />
            <Stat label="Last avalanche" value={view.last} color={COLORS.infected} />
            <Stat label="Largest" value={view.largest} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused after ${view.added} grains; ${view.avalanches} avalanches recorded`} />
          <p className="text-xs text-muted">
            {view.avalanches} avalanches recorded; {view.lost} grains have fallen off the edge. Avalanche size is the number of topplings caused by one grain.
          </p>
          <SeriesChart
            title="Avalanche size distribution (log–log)"
            label={`Log–log chart of the frequency of avalanche sizes over ${view.avalanches} avalanches, in logarithmic bins.`}
            data={bins.map((b) => ({ size: Math.sqrt(b.from * b.to), density: b.density }))}
            xKey="size"
            xLabel="Size ≈"
            series={[{ key: "density", name: "Frequency per unit size", color: COLORS.infected }]}
            xScale="log"
            yScale="log"
            xDomain={["auto", "auto"]}
            yFormat={(v) => v.toExponential(0)}
            xFormat={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v)))}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={() => drop(1)} onReset={() => reset(true)} />
            <Slider label="Drop rate" value={rate} min={1} max={2000} step={1} onChange={setRate} format={(v) => `${v} grains/s`} />
            <p className="text-xs text-muted">Step drops one grain. Reset fills every site with 0–3 grains at random, so avalanches begin sooner than from an empty table; the mean height then climbs to a stationary value.</p>
          </ControlGroup>
          <ControlGroup title="Driving">
            <Select label="Drop site" value={site} onChange={(e) => setSite(e.target.value as DropSite)}>
              <option value="random">Random site</option>
              <option value="centre">Always the centre</option>
            </Select>
            <button type="button" className="text-left text-xs text-accent underline-offset-2 hover:underline" onClick={() => reset(false)}>
              Start from an empty table instead
            </button>
          </ControlGroup>
        </>
      }
    />
  );
}

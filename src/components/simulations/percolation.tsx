"use client";

import { useEffect, useRef, useState } from "react";
import { Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createPercolation, findRoot, fromOrder, occupyNext, spanningRoot, SQUARE_SITE_PC, type PercolationState } from "@/lib/simulations/percolation";
import { mulberry32 } from "@/lib/simulations/rng";
import { SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, paintGrid, randomSeed, rgb, setPixel, useAnimationLoop, useCanvasSize, useMutableSim, useRunState } from "./use-simulation";

const L = 100;
const N = L * L;
const EMPTY = rgb(COLORS.bg);
const SPANNING = rgb(COLORS.warn);
const LARGEST = rgb(COLORS.accent);
const OTHERS = [rgb("#2E5A60"), rgb("#3D5A47"), rgb("#4A4F66"), rgb("#5A4A3C"), rgb("#36505A")];

interface Sim {
  lattice: PercolationState;
  curve: { p: number; largest: number }[];
}

function sample(curve: Sim["curve"], lattice: PercolationState) {
  curve.push({ p: lattice.occupied / N, largest: lattice.largest / N });
}

/** Occupies sites up to `target`, sampling the largest-cluster curve every L sites. */
function fillTo(sim: Sim, target: number) {
  while (sim.lattice.occupied < target && occupyNext(sim.lattice)) if (sim.lattice.occupied % L === 0) sample(sim.curve, sim.lattice);
}

function makeSim(order: Int32Array, p: number): Sim {
  const sim: Sim = { lattice: fromOrder(L, order), curve: [{ p: 0, largest: 0 }] };
  fillTo(sim, Math.round(p * N));
  return sim;
}

export default function Percolation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scratch = useRef<HTMLCanvasElement | null>(null);
  const carry = useRef(0);
  const [order, setOrder] = useState(() => createPercolation(L, mulberry32(1957)).order);
  const [rate, setRate] = useState(400);
  const [pauseOnSpan, setPauseOnSpan] = useState(true);
  const { get, view, replace } = useMutableSim(
    () => makeSim(createPercolation(L, mulberry32(1957)).order, 0.45),
    (s) => ({ occupied: s.lattice.occupied, largest: s.lattice.largest, spanAt: s.lattice.spanAt, spans: spanningRoot(s.lattice) >= 0, curve: s.curve.slice() }),
  );
  const [running, setRunning] = useRunState(false);
  const size = useCanvasSize(canvasRef);
  const p = view.occupied / N;
  const full = view.occupied >= N;

  const grow = (sites: number) => {
    const sim = get();
    const spannedBefore = sim.lattice.spanAt >= 0;
    fillTo(sim, Math.min(N, sim.lattice.occupied + sites));
    replace(sim);
    if (sim.lattice.occupied >= N || (pauseOnSpan && !spannedBefore && sim.lattice.spanAt >= 0)) setRunning(false);
  };

  useAnimationLoop((dt) => {
    carry.current += (rate * dt) / 1000;
    const sites = Math.floor(carry.current);
    if (sites < 1) return;
    carry.current -= sites;
    grow(sites);
  }, running);

  useEffect(() => {
    const { lattice } = get();
    const ctx = context2d(canvasRef.current);
    if (!ctx || size.width === 0) return;
    const span = spanningRoot(lattice);
    let largestRoot = -1;
    for (let i = 0; i < N; i++) if (lattice.isOpen[i] && lattice.parent[i] === i && (largestRoot < 0 || lattice.clusterSize[i]! > lattice.clusterSize[largestRoot]!)) largestRoot = i;
    paintGrid(ctx, size, L, L, scratch, (data) => {
      for (let i = 0; i < N; i++) {
        if (!lattice.isOpen[i]) {
          setPixel(data, i, EMPTY);
          continue;
        }
        const r = findRoot(lattice, i);
        setPixel(data, i, r === span ? SPANNING : r === largestRoot ? LARGEST : OTHERS[r % OTHERS.length]!);
      }
    });
  });

  const setP = (next: number) => {
    const target = Math.round(next * N);
    const sim = get();
    if (target >= sim.lattice.occupied) {
      fillTo(sim, target);
      replace(sim);
    } else replace(makeSim(order, next));
  };
  const reshuffle = () => {
    const next = createPercolation(L, mulberry32(randomSeed())).order;
    setOrder(next);
    replace(makeSim(next, p));
  };

  return (
    <SimulationFrame
      slug="percolation"
      stage={
        <>
          <div className="mx-auto w-full max-w-[min(100%,70vh)]">
            <canvas
              ref={canvasRef}
              data-testid="sim-canvas"
              role="img"
              aria-label={`${L} by ${L} lattice with ${(p * 100).toFixed(1)}% of sites occupied. The largest cluster holds ${view.largest} sites. ${view.spans ? "A cluster spans from top to bottom." : "No cluster spans from top to bottom."}`}
              className={`${canvasClass} aspect-square`}
            />
          </div>
          <SwatchLegend
            items={[
              { label: "Spanning cluster (top to bottom)", color: COLORS.warn, shape: "square" },
              { label: "Largest cluster", color: COLORS.accent, shape: "square" },
              { label: "Other clusters", color: "#2E5A60", shape: "square" },
              { label: "Empty site", color: COLORS.bg, shape: "square" },
            ]}
          />
          <StatRow>
            <Stat label="Occupied sites" value={<span>Sites {view.occupied}</span>} testId="sim-counter" />
            <Stat label="Occupation p" value={p.toFixed(3)} color={COLORS.accent2} />
            <Stat label="Largest cluster" value={`${((view.largest / N) * 100).toFixed(1)}%`} color={COLORS.accent} />
            <Stat label="Spans?" value={view.spans ? "Yes" : "No"} color={view.spans ? COLORS.warn : undefined} testId="sim-spans" />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused at p = ${p.toFixed(3)}; ${view.spans ? "a spanning cluster exists" : "no spanning cluster"}`} />
          <p className="text-xs text-muted">
            {view.spanAt > 0
              ? `In this sample a cluster first joined the top and bottom rows at p = ${(view.spanAt / N).toFixed(3)}. `
              : "No cluster has joined the top and bottom rows yet. "}
            The threshold for an infinite square lattice is p<sub>c</sub> ≈ {SQUARE_SITE_PC}; a finite lattice spans at somewhat different values from sample to sample.
          </p>
          <SeriesChart
            title="Largest cluster as p increases"
            label="Line chart of the share of sites in the largest cluster against the occupation probability, with the square-lattice threshold marked."
            data={view.curve}
            xKey="p"
            xLabel="p ="
            series={[{ key: "largest", name: "Largest cluster / sites", color: COLORS.accent }]}
            xDomain={[0, 1]}
            yDomain={[0, 1]}
            referenceX={{ value: SQUARE_SITE_PC, label: "p_c" }}
            xFormat={(v) => v.toFixed(2)}
            yFormat={(v) => v.toFixed(2)}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={() => grow(L)} onReset={() => replace(makeSim(order, 0))} startDisabled={full} />
            <Slider label="Fill rate" value={rate} min={20} max={3000} step={20} onChange={setRate} format={(v) => `${v} sites/s`} />
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={pauseOnSpan} onChange={(e) => setPauseOnSpan(e.target.checked)} className="size-4 accent-accent" />
              Pause when a spanning cluster first appears
            </label>
            <p className="text-xs text-muted">Start occupies empty sites one at a time in a fixed random order. Step adds {L} sites. Reset empties the lattice.</p>
          </ControlGroup>
          <ControlGroup title="Occupation">
            <Slider label="Occupation probability p" value={Number(p.toFixed(3))} min={0} max={1} step={0.005} onChange={setP} format={(v) => v.toFixed(3)} />
            <Button size="sm" data-testid="sim-random" onClick={reshuffle}>
              <Shuffle aria-hidden /> New random sample
            </Button>
          </ControlGroup>
        </>
      }
    />
  );
}

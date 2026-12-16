"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  averageClustering, averagePathLength, latticeEdgeTotal, rewireNext, ringLattice, type Graph, type RewiringState,
} from "@/lib/simulations/networks";
import { mulberry32, type Rng } from "@/lib/simulations/rng";
import { SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, randomSeed, useCanvasSize, useFixedRateLoop, useMutableSim, useRunState } from "./use-simulation";

const SWEEP_EXPONENTS = [-4, -3.5, -3, -2.5, -2, -1.5, -1, -0.5, 0];
const SWEEP_REALISATIONS = 3;

interface Sim {
  ring: RewiringState;
  rng: Rng;
  c0: number;
  l0: number;
  c: number;
  l: number;
  connected: number;
}

function measure(graph: Graph) {
  const apl = averagePathLength(graph);
  return { c: averageClustering(graph), l: apl.length, connected: apl.connectedPairs };
}

function makeSim(n: number, half: number, seed: number): Sim {
  const ring = ringLattice(n, half);
  const m = measure(ring.graph);
  return { ring, rng: mulberry32(seed), c0: m.c, l0: m.l, ...m };
}

/** C(p)/C(0) and L(p)/L(0) averaged over a few realisations: the shape of Watts and Strogatz's Figure 2. */
function sweep(n: number, half: number) {
  const base = measure(ringLattice(n, half).graph);
  return SWEEP_EXPONENTS.map((e) => {
    const p = 10 ** e;
    let c = 0;
    let l = 0;
    for (let r = 0; r < SWEEP_REALISATIONS; r++) {
      const ring = ringLattice(n, half);
      const rng = mulberry32(1000 * r + Math.round(e * 10) + 7);
      while (rewireNext(ring, p, rng));
      const m = measure(ring.graph);
      c += m.c / base.c;
      l += m.l / base.l;
    }
    return { p, clustering: c / SWEEP_REALISATIONS, pathLength: l / SWEEP_REALISATIONS };
  });
}

export default function WattsStrogatz() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [n, setN] = useState(60);
  const [half, setHalf] = useState(2);
  const [exponent, setExponent] = useState(-1);
  const [rate, setRate] = useState(20);
  const p = 10 ** exponent;
  const { get, view, publish, replace } = useMutableSim(
    () => makeSim(60, 2, 1998),
    (s) => ({ cursor: s.ring.cursor, total: latticeEdgeTotal(s.ring), rewired: s.ring.rewired, c: s.c / s.c0, l: s.l / s.l0, connected: s.connected }),
  );
  const [running, setRunning] = useRunState(false);
  const size = useCanvasSize(canvasRef);
  const finished = view.cursor >= view.total;
  const curve = useMemo(() => sweep(n, half), [n, half]);

  const advance = () => {
    const sim = get();
    if (!rewireNext(sim.ring, p, sim.rng)) {
      setRunning(false);
      return;
    }
    Object.assign(sim, measure(sim.ring.graph));
    publish();
    if (sim.ring.cursor >= latticeEdgeTotal(sim.ring)) setRunning(false);
  };
  useFixedRateLoop(advance, rate, running, 4);

  useEffect(() => {
    const sim = get();
    const ctx = context2d(canvasRef.current);
    const { width: w, height: h } = size;
    if (!ctx || w === 0) return;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    const { n: nodes, graph, cursor } = sim.ring;
    const R = Math.min(w, h) / 2 - 16;
    const X = (i: number) => w / 2 + R * Math.cos((2 * Math.PI * i) / nodes - Math.PI / 2);
    const Y = (i: number) => h / 2 + R * Math.sin((2 * Math.PI * i) / nodes - Math.PI / 2);
    const latticeDistance = (i: number, j: number) => Math.min((i - j + nodes) % nodes, (j - i + nodes) % nodes);
    ctx.lineWidth = 1;
    for (let i = 0; i < nodes; i++) {
      for (const j of graph[i]!) {
        if (j < i) continue;
        const shortcut = latticeDistance(i, j) > sim.ring.half;
        ctx.strokeStyle = shortcut ? COLORS.accent : COLORS.line;
        ctx.globalAlpha = shortcut ? 0.9 : 0.8;
        ctx.beginPath();
        ctx.moveTo(X(i), Y(i));
        if (shortcut) ctx.quadraticCurveTo((X(i) + X(j) + w) / 4, (Y(i) + Y(j) + h) / 4, X(j), Y(j));
        else ctx.lineTo(X(j), Y(j));
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    const current = cursor < latticeEdgeTotal(sim.ring) ? cursor % nodes : -1;
    const radius = nodes <= 80 ? 4 : 2.5;
    for (let i = 0; i < nodes; i++) {
      ctx.fillStyle = i === current ? COLORS.warn : COLORS.accent2;
      ctx.beginPath();
      ctx.arc(X(i), Y(i), i === current ? radius + 2 : radius, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const rebuild = (nextN: number, nextHalf: number) => replace(makeSim(nextN, nextHalf, randomSeed()));

  return (
    <SimulationFrame
      slug="watts-strogatz"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Ring of ${n} nodes, each first linked to ${half} neighbours on either side. ${view.cursor} of ${view.total} lattice edges considered, ${view.rewired} rewired. Clustering ${view.c.toFixed(2)} and mean path length ${view.l.toFixed(2)} of their lattice values.`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] sm:aspect-[16/10]`}
          />
          <SwatchLegend
            items={[
              { label: "Lattice edge", color: COLORS.line, shape: "line" },
              { label: "Rewired shortcut", color: COLORS.accent, shape: "line" },
              { label: "Node whose edge is being considered", color: COLORS.warn },
            ]}
          />
          <StatRow>
            <Stat label="Edges considered" value={<span>Edge {view.cursor}</span>} testId="sim-counter" />
            <Stat label="Rewired" value={view.rewired} color={COLORS.accent} />
            <Stat label="C / C(0)" value={view.c.toFixed(3)} color={COLORS.accent2} testId="sim-clustering" />
            <Stat label="L / L(0)" value={view.l.toFixed(3)} color={COLORS.warn} testId="sim-path-length" />
          </StatRow>
          <RunStatus running={running} pausedText={`${finished ? "All edges considered" : "Paused"}: ${view.rewired} of ${view.total} edges rewired`} />
          <p className="text-xs text-muted">
            {finished ? `Done: every one of the ${view.total} lattice edges has been considered. ` : `${view.total - view.cursor} lattice edges still to consider. `}
            {view.connected < 1 ? `Rewiring has disconnected the network; path length is averaged over the ${(view.connected * 100).toFixed(1)}% of pairs that are connected.` : null}
          </p>
          <SeriesChart
            title={`Clustering and path length against p (N = ${n}, k = ${2 * half})`}
            label={`Chart of normalised clustering C(p)/C(0) and path length L(p)/L(0) against the rewiring probability p on a log scale, averaged over ${SWEEP_REALISATIONS} realisations per value. The current p is ${p.toPrecision(2)}.`}
            data={curve}
            xKey="p"
            xLabel="p ="
            series={[
              { key: "clustering", name: "C(p) / C(0)", color: COLORS.accent2 },
              { key: "pathLength", name: "L(p) / L(0)", color: COLORS.warn },
            ]}
            xScale="log"
            xDomain={[1e-4, 1]}
            yDomain={[0, 1.05]}
            referenceX={{ value: p, label: "current p" }}
            xFormat={(v) => v.toExponential(0)}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={advance} onReset={() => rebuild(n, half)} startDisabled={finished} />
            <Slider label="Speed" value={rate} min={1} max={120} onChange={setRate} format={(v) => `${v} edges/s`} />
            <p className="text-xs text-muted">Reset restores the ring lattice. Start considers the lattice edges one at a time, as in the original construction.</p>
          </ControlGroup>
          <ControlGroup title="Rewiring">
            <Slider
              label="Rewiring probability p"
              value={exponent}
              min={-4}
              max={0}
              step={0.1}
              onChange={setExponent}
              format={() => (p >= 0.01 ? p.toFixed(2) : p.toExponential(1))}
              hint="Logarithmic slider from 0.0001 to 1. Applies to edges not yet considered."
            />
          </ControlGroup>
          <ControlGroup title="Lattice">
            <Slider label="Nodes N" value={n} min={20} max={200} step={10} onChange={(v) => { setN(v); rebuild(v, half); }} />
            <Slider label="Neighbours per side" value={half} min={1} max={5} onChange={(v) => { setHalf(v); rebuild(n, v); }} hint={`Mean degree k = ${2 * half}.`} />
          </ControlGroup>
        </>
      }
    />
  );
}

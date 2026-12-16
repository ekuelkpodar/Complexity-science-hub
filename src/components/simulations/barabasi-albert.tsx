"use client";

import { useEffect, useRef, useState } from "react";
import { Select } from "@/components/ui/input";
import {
  addNode, createGrowth, degreeHistogram, edgeCount, logLogSlope, maxDegree, relaxLayout, type AttachmentRule, type GrowthState, type Positions,
} from "@/lib/simulations/networks";
import { mulberry32, type Rng } from "@/lib/simulations/rng";
import { SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, randomSeed, useCanvasSize, useFixedRateLoop, useMutableSim, useRunState } from "./use-simulation";

interface Sim {
  growth: GrowthState;
  pos: Positions;
  rng: Rng;
  newest: number;
}

function makeSim(m: number, seed: number): Sim {
  const growth = createGrowth(m);
  const rng = mulberry32(seed);
  const pos = { x: [] as number[], y: [] as number[] };
  relaxLayout(growth.graph, pos, rng, 20, 0.05);
  return { growth, pos, rng, newest: -1 };
}

export default function BarabasiAlbert() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [m, setM] = useState(2);
  const [maxNodes, setMaxNodes] = useState(250);
  const [rule, setRule] = useState<AttachmentRule>("preferential");
  const [rate, setRate] = useState(10);
  const { get, view, publish, replace } = useMutableSim(
    () => makeSim(2, 1999),
    (s) => ({ nodes: s.growth.graph.length, edges: edgeCount(s.growth.graph), maxK: maxDegree(s.growth.graph), hist: degreeHistogram(s.growth.graph) }),
  );
  const [running, setRunning] = useRunState(true);
  const size = useCanvasSize(canvasRef);
  const full = view.nodes >= maxNodes;

  const advance = () => {
    const sim = get();
    if (sim.growth.graph.length >= maxNodes) {
      setRunning(false);
      return;
    }
    sim.newest = addNode(sim.growth, rule, sim.rng);
    relaxLayout(sim.growth.graph, sim.pos, sim.rng, sim.growth.graph.length > 200 ? 1 : 3);
    publish();
  };
  useFixedRateLoop(advance, rate, running, 2);

  useEffect(() => {
    const sim = get();
    const ctx = context2d(canvasRef.current);
    const { width: w, height: h } = size;
    if (!ctx || w === 0) return;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    const pad = 14;
    const X = (i: number) => pad + sim.pos.x[i]! * (w - 2 * pad);
    const Y = (i: number) => pad + sim.pos.y[i]! * (h - 2 * pad);
    const g = sim.growth.graph;
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < g.length; i++) {
      for (const j of g[i]!) {
        if (j < i) continue;
        ctx.moveTo(X(i), Y(i));
        ctx.lineTo(X(j), Y(j));
      }
    }
    ctx.stroke();
    const kMax = Math.max(1, maxDegree(g));
    for (let i = 0; i < g.length; i++) {
      const k = g[i]!.size;
      ctx.fillStyle = i === sim.newest ? COLORS.warn : k >= 0.5 * kMax ? COLORS.accent : COLORS.accent2;
      ctx.beginPath();
      ctx.arc(X(i), Y(i), 2 + 7 * Math.sqrt(k / kMax), 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const slope = logLogSlope(view.hist, m);
  const restart = (nextM = m) => replace(makeSim(nextM, randomSeed()));

  return (
    <SimulationFrame
      slug="barabasi-albert"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Growing network with ${view.nodes} nodes and ${view.edges} edges under ${rule} attachment; the largest degree is ${view.maxK}. Node size grows with degree.`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] sm:aspect-[16/10]`}
          />
          <SwatchLegend
            items={[
              { label: "Newest node", color: COLORS.warn },
              { label: "Hub (degree ≥ half the maximum)", color: COLORS.accent },
              { label: "Other nodes", color: COLORS.accent2 },
            ]}
          />
          <StatRow>
            <Stat label="Nodes" value={<span>Nodes {view.nodes}</span>} testId="sim-counter" />
            <Stat label="Edges" value={view.edges} />
            <Stat label="Max degree" value={view.maxK} color={COLORS.accent} testId="sim-max-degree" />
            <Stat label="Log–log slope" value={slope === null ? "—" : slope.toFixed(2)} />
          </StatRow>
          <RunStatus running={running} pausedText={`${full ? "Reached the target size" : "Paused"} at ${view.nodes} nodes; largest degree ${view.maxK}`} />
          <p className="text-xs text-muted">
            The slope is a least-squares fit of log(count) against log(degree) for degrees ≥ m. It is a rough, noisy indicator for networks this small, not an estimate of
            the asymptotic exponent.
          </p>
          <SeriesChart
            title="Degree distribution (log–log)"
            label={`Log–log chart of the number of nodes with each degree; the largest degree is ${view.maxK}.`}
            data={view.hist}
            xKey="degree"
            xLabel="Degree"
            series={[{ key: "count", name: "Nodes", color: COLORS.accent }]}
            xScale="log"
            yScale="log"
            xDomain={["auto", "auto"]}
            yDomain={[0.8, "auto"]}
            yFormat={(v) => String(Math.round(v))}
            xFormat={(v) => String(Math.round(v))}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={advance} onReset={() => restart()} startDisabled={full} />
            <Slider label="Speed" value={rate} min={1} max={30} onChange={setRate} format={(v) => `${v} nodes/s`} />
          </ControlGroup>
          <ControlGroup title="Growth">
            <Select label="Attachment rule" value={rule} onChange={(e) => setRule(e.target.value as AttachmentRule)}>
              <option value="preferential">Preferential (probability ∝ degree)</option>
              <option value="uniform">Uniform (every node equally likely)</option>
            </Select>
            <Slider label="Links per new node m" value={m} min={1} max={5} onChange={(v) => { setM(v); restart(v); }} />
            <Slider label="Final size" value={maxNodes} min={50} max={400} step={10} onChange={setMaxNodes} />
            <p className="text-xs text-muted">Switch to uniform attachment and reset to compare: hubs are much smaller without the preference.</p>
          </ControlGroup>
        </>
      }
    />
  );
}

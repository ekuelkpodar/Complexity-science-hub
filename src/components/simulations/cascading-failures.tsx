"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Network } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { aliveCount, cascadeStep, createCascade, largestComponent, triggerFailure, type CascadeState } from "@/lib/simulations/cascade";
import { edgeList, generateNetwork, layoutNetwork, type Adjacency, type Layout, type NetworkModel } from "@/lib/simulations/contagion";
import { mulberry32 } from "@/lib/simulations/rng";
import { SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, mix, randomSeed, rgb, useCanvasSize, useFixedRateLoop, useMutableSim, useRunState } from "./use-simulation";

type Attack = "max-load" | "random";

interface Net {
  adjacency: Adjacency;
  edges: [number, number][];
  layout: Layout;
  seed: number;
}

interface Sim {
  cascade: CascadeState;
  target: number;
  history: { stage: number; survivors: number; giant: number }[];
}

function makeNet(model: NetworkModel, n: number, seed: number): Net {
  const rng = mulberry32(seed);
  const adjacency = generateNetwork(model, n, 4, rng);
  return { adjacency, edges: edgeList(adjacency), layout: layoutNetwork(adjacency, rng), seed };
}

function pickTarget(c: CascadeState, attack: Attack, seed: number): number {
  if (attack === "random") return Math.floor(mulberry32(seed + 17)() * c.alive.length);
  let best = 0;
  for (let i = 1; i < c.load.length; i++) if (c.load[i]! > c.load[best]!) best = i;
  return best;
}

function makeSim(net: Net, tolerance: number, attack: Attack): Sim {
  const cascade = createCascade(net.adjacency, tolerance);
  const n = net.adjacency.length;
  const target = pickTarget(cascade, attack, net.seed);
  triggerFailure(cascade, [target]);
  return { cascade, target, history: [{ stage: 0, survivors: aliveCount(cascade) / n, giant: largestComponent(net.adjacency, cascade.alive) / n }] };
}

/** Final share of nodes in the largest live component after the full cascade, for a range of tolerances. */
function toleranceSweep(net: Net, attack: Attack) {
  const n = net.adjacency.length;
  return Array.from({ length: 11 }, (_, k) => {
    const alpha = k / 10;
    const sim = makeSim(net, alpha, attack);
    while (!sim.cascade.finished) cascadeStep(sim.cascade);
    return { alpha, giant: largestComponent(net.adjacency, sim.cascade.alive) / n };
  });
}

const OK = rgb(COLORS.accent2);
const STRAINED = rgb(COLORS.warn);
const MODEL_LABEL: Record<NetworkModel, string> = { "erdos-renyi": "random", "watts-strogatz": "small-world", "barabasi-albert": "preferential-attachment" };

export default function CascadingFailures() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [model, setModel] = useState<NetworkModel>("erdos-renyi");
  const [nodes, setNodes] = useState(100);
  const [tolerance, setTolerance] = useState(0.2);
  const [attack, setAttack] = useState<Attack>("max-load");
  const [net, setNet] = useState(() => makeNet("erdos-renyi", 100, 2003));
  const { get, view, replace } = useMutableSim(
    () => makeSim(makeNet("erdos-renyi", 100, 2003), 0.2, "max-load"),
    (s) => ({ stage: s.cascade.stage, finished: s.cascade.finished, history: s.history, target: s.target }),
  );
  const [running, setRunning] = useRunState(false);
  const size = useCanvasSize(canvasRef);
  const curve = useMemo(() => toleranceSweep(net, attack), [net, attack]);
  const n = net.adjacency.length;
  const latest = view.history[view.history.length - 1]!;

  const advance = () => {
    const sim = get();
    if (sim.cascade.finished) {
      setRunning(false);
      return;
    }
    cascadeStep(sim.cascade);
    sim.history = [...sim.history, { stage: sim.cascade.stage, survivors: aliveCount(sim.cascade) / n, giant: largestComponent(net.adjacency, sim.cascade.alive) / n }];
    replace(sim);
    if (sim.cascade.finished) setRunning(false);
  };
  useFixedRateLoop(advance, 1.5, running, 1);

  useEffect(() => {
    const { cascade, target } = get();
    const ctx = context2d(canvasRef.current);
    const { width: w, height: h } = size;
    if (!ctx || w === 0) return;
    const pad = 16;
    const X = (i: number) => pad + net.layout.x[i]! * (w - 2 * pad);
    const Y = (i: number) => pad + net.layout.y[i]! * (h - 2 * pad);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (const [a, b] of net.edges) {
      const live = cascade.alive[a] && cascade.alive[b];
      ctx.strokeStyle = live ? COLORS.line : COLORS.panel;
      ctx.beginPath();
      ctx.moveTo(X(a), Y(a));
      ctx.lineTo(X(b), Y(b));
      ctx.stroke();
    }
    for (let i = 0; i < n; i++) {
      const alive = cascade.alive[i];
      let fill: string = COLORS.infected;
      if (alive) {
        const c = mix(OK, STRAINED, cascade.load[i]! / cascade.capacity[i]!);
        fill = cascade.load[i]! > cascade.capacity[i]! ? COLORS.infected : `rgb(${c[0]},${c[1]},${c[2]})`;
      }
      ctx.globalAlpha = alive ? 1 : 0.35;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(X(i), Y(i), i === target ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (alive && cascade.load[i]! > cascade.capacity[i]!) {
        ctx.strokeStyle = COLORS.ink;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  });

  const restart = (nextNet = net, nextTolerance = tolerance, nextAttack = attack) => {
    setRunning(false);
    replace(makeSim(nextNet, nextTolerance, nextAttack));
  };
  const regenerate = (nextModel = model, nextNodes = nodes) => {
    const next = makeNet(nextModel, nextNodes, randomSeed());
    setNet(next);
    restart(next);
  };

  return (
    <SimulationFrame
      slug="cascading-failures"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`${MODEL_LABEL[model]} network of ${n} nodes at cascade stage ${view.stage}. ${Math.round(latest.survivors * n)} nodes are working; the largest connected group holds ${Math.round(latest.giant * n)}.`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] sm:aspect-[16/10]`}
          />
          <SwatchLegend
            items={[
              { label: "Working, lightly loaded", color: COLORS.accent2 },
              { label: "Working, near capacity", color: COLORS.warn },
              { label: "Over capacity (fails next stage) / failed", color: COLORS.infected },
            ]}
          />
          <StatRow>
            <Stat label="Cascade stage" value={<span>Stage {view.stage}</span>} testId="sim-counter" />
            <Stat label="Working nodes" value={Math.round(latest.survivors * n)} color={COLORS.accent2} testId="sim-survivors" />
            <Stat label="Largest component" value={`${(latest.giant * 100).toFixed(0)}%`} color={COLORS.accent} />
            <Stat label="Tolerance α" value={tolerance.toFixed(2)} />
          </StatRow>
          <RunStatus running={running} pausedText={`${view.finished ? "Cascade over" : "Paused"} at stage ${view.stage}: ${Math.round(latest.survivors * n)} of ${n} nodes working`} />
          <p className="text-xs text-muted">
            Stage 0 removes the {attack === "max-load" ? "most heavily loaded node" : "randomly chosen node"} (drawn larger). Each later stage removes every node whose load exceeds its
            capacity, all at once. {view.finished ? "No node is over capacity, so the cascade has stopped." : null}
          </p>
          <div className="grid gap-4 [&>*]:min-w-0 md:grid-cols-2">
            <SeriesChart
              title="This cascade"
              label="Line chart of the share of working nodes and the largest connected component at each cascade stage."
              data={view.history}
              xKey="stage"
              xLabel="Stage"
              series={[
                { key: "survivors", name: "Working", color: COLORS.accent2 },
                { key: "giant", name: "Largest component", color: COLORS.accent },
              ]}
              yDomain={[0, 1]}
              yFormat={(v) => `${Math.round(v * 100)}%`}
            />
            <SeriesChart
              title="Final largest component vs tolerance"
              label="Line chart of the share of nodes in the largest component after the whole cascade, for tolerance values from 0 to 1 on this network."
              data={curve}
              xKey="alpha"
              xLabel="α ="
              series={[{ key: "giant", name: "Largest component", color: COLORS.accent }]}
              yDomain={[0, 1]}
              xDomain={[0, 1]}
              referenceX={{ value: tolerance, label: "current α" }}
              yFormat={(v) => `${Math.round(v * 100)}%`}
            />
          </div>
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={advance} onReset={() => restart()} startDisabled={view.finished} />
            <p className="text-xs text-muted">Reset restores every node on the same network and removes the initial target again.</p>
          </ControlGroup>
          <ControlGroup title="Capacity">
            <Slider
              label="Tolerance α"
              value={tolerance}
              min={0}
              max={1}
              step={0.01}
              onChange={(v) => { setTolerance(v); restart(net, v); }}
              format={(v) => v.toFixed(2)}
              hint="Capacity = (1 + α) × initial load. Changing it restarts the cascade."
            />
            <Select label="Initial failure" value={attack} onChange={(e) => { const a = e.target.value as Attack; setAttack(a); restart(net, tolerance, a); }}>
              <option value="max-load">Most loaded node (targeted)</option>
              <option value="random">Random node</option>
            </Select>
          </ControlGroup>
          <ControlGroup title="Network">
            <Select label="Network model" value={model} onChange={(e) => { const m = e.target.value as NetworkModel; setModel(m); regenerate(m); }}>
              <option value="erdos-renyi">Random (Erdős–Rényi)</option>
              <option value="watts-strogatz">Small world (Watts–Strogatz)</option>
              <option value="barabasi-albert">Preferential attachment (Barabási–Albert)</option>
            </Select>
            <Slider label="Nodes" value={nodes} min={40} max={200} step={10} onChange={(v) => { setNodes(v); regenerate(model, v); }} hint="Mean degree is fixed at about 4." />
            <Button size="sm" data-testid="sim-generate" onClick={() => regenerate()}>
              <Network aria-hidden /> Generate network
            </Button>
          </ControlGroup>
        </>
      }
    />
  );
}

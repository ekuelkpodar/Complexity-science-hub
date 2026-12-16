"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Network } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { edgeList, generateNetwork, layoutNetwork, meanDegreeOf, type Adjacency, type Layout, type NetworkModel } from "@/lib/simulations/contagion";
import { mulberry32 } from "@/lib/simulations/rng";
import { countAdopters, drawThresholds, seedAdopters, stepThreshold } from "@/lib/simulations/threshold";
import { SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, randomSeed, useCanvasSize, useFixedRateLoop, useMutableSim, useRunState } from "./use-simulation";

const SWEEP_TRIALS = 6;

interface Net {
  adjacency: Adjacency;
  edges: [number, number][];
  layout: Layout;
  seed: number;
}

interface Config {
  mean: number;
  sd: number;
  seeds: number;
}

interface Sim {
  adopted: Uint8Array;
  previous: Uint8Array;
  thresholds: Float64Array;
  step: number;
  finished: boolean;
  history: { step: number; adopters: number }[];
}

function makeNet(model: NetworkModel, n: number, degree: number, seed: number): Net {
  const rng = mulberry32(seed);
  const adjacency = generateNetwork(model, n, degree, rng);
  return { adjacency, edges: edgeList(adjacency), layout: layoutNetwork(adjacency, rng), seed };
}

function makeSim(net: Net, c: Config, trial: number): Sim {
  const n = net.adjacency.length;
  const adopted = seedAdopters(n, c.seeds, mulberry32(net.seed + 31 + trial * 977));
  const thresholds = drawThresholds(n, c.mean, c.sd, mulberry32(net.seed + 57 + trial * 389));
  return { adopted, previous: adopted, thresholds, step: 0, finished: false, history: [{ step: 0, adopters: countAdopters(adopted) / n }] };
}

function runToEnd(net: Net, c: Config, trial: number): number {
  const sim = makeSim(net, c, trial);
  for (let guard = 0; guard < 10 * net.adjacency.length; guard++) {
    const next = stepThreshold(sim.adopted, net.adjacency, sim.thresholds);
    if (countAdopters(next) === countAdopters(sim.adopted)) break;
    sim.adopted = next;
  }
  return countAdopters(sim.adopted) / net.adjacency.length;
}

export default function InnovationDiffusion() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [model, setModel] = useState<NetworkModel>("erdos-renyi");
  const [nodes, setNodes] = useState(150);
  const [degree, setDegree] = useState(6);
  const [config, setConfig] = useState<Config>({ mean: 0.18, sd: 0.05, seeds: 3 });
  const [net, setNet] = useState(() => makeNet("erdos-renyi", 150, 6, 1978));
  const trial = useRef(0);
  const { get, view, publish, replace } = useMutableSim(
    () => makeSim(makeNet("erdos-renyi", 150, 6, 1978), { mean: 0.18, sd: 0.05, seeds: 3 }, 0),
    (s) => ({ step: s.step, finished: s.finished, history: s.history }),
  );
  const [running, setRunning] = useRunState(false);
  const size = useCanvasSize(canvasRef);
  const n = net.adjacency.length;
  const share = view.history[view.history.length - 1]!.adopters;

  const sweep = useMemo(
    () =>
      Array.from({ length: 17 }, (_, k) => {
        const mean = k * 0.025;
        let total = 0;
        for (let t = 0; t < SWEEP_TRIALS; t++) total += runToEnd(net, { ...config, mean }, 100 + t);
        return { mean, adopters: total / SWEEP_TRIALS };
      }),
    [net, config],
  );

  const advance = () => {
    const sim = get();
    if (sim.finished) {
      setRunning(false);
      return;
    }
    const next = stepThreshold(sim.adopted, net.adjacency, sim.thresholds);
    sim.step++;
    sim.previous = sim.adopted;
    sim.finished = countAdopters(next) === countAdopters(sim.adopted);
    sim.adopted = next;
    sim.history = [...sim.history, { step: sim.step, adopters: countAdopters(next) / n }];
    publish();
    if (sim.finished) setRunning(false);
  };
  useFixedRateLoop(advance, 3, running, 1);

  useEffect(() => {
    const sim = get();
    const ctx = context2d(canvasRef.current);
    const { width: w, height: h } = size;
    if (!ctx || w === 0) return;
    const pad = 16;
    const X = (i: number) => pad + net.layout.x[i]! * (w - 2 * pad);
    const Y = (i: number) => pad + net.layout.y[i]! * (h - 2 * pad);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    ctx.strokeStyle = COLORS.line;
    ctx.beginPath();
    for (const [a, b] of net.edges) {
      ctx.moveTo(X(a), Y(a));
      ctx.lineTo(X(b), Y(b));
    }
    ctx.stroke();
    const radius = n <= 80 ? 5 : n <= 160 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = sim.adopted[i] ? (sim.previous[i] ? COLORS.accent : COLORS.warn) : COLORS.muted;
      ctx.globalAlpha = sim.adopted[i] ? 1 : 0.55;
      ctx.beginPath();
      ctx.arc(X(i), Y(i), radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });

  const restart = (nextNet = net, c = config) => {
    setRunning(false);
    trial.current++;
    replace(makeSim(nextNet, c, trial.current));
  };
  const regenerate = (m = model, nn = nodes, d = degree) => {
    const next = makeNet(m, nn, d, randomSeed());
    setNet(next);
    restart(next);
  };
  const patch = (p: Partial<Config>) => {
    const c = { ...config, ...p };
    setConfig(c);
    restart(net, c);
  };

  return (
    <SimulationFrame
      slug="innovation-diffusion"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Social network of ${n} people at step ${view.step}; ${(share * 100).toFixed(0)}% have adopted. Mean adoption threshold ${config.mean.toFixed(2)}.`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] sm:aspect-[16/10]`}
          />
          <SwatchLegend
            items={[
              { label: "Adopted", color: COLORS.accent },
              { label: "Adopted this step", color: COLORS.warn },
              { label: "Not adopted", color: COLORS.muted },
            ]}
          />
          <StatRow>
            <Stat label="Time step" value={<span>Step {view.step}</span>} testId="sim-counter" />
            <Stat label="Adopters" value={`${(share * 100).toFixed(1)}%`} color={COLORS.accent} testId="sim-adopters" />
            <Stat label="Mean threshold" value={config.mean.toFixed(3)} />
            <Stat label="Mean degree" value={meanDegreeOf(net.adjacency).toFixed(2)} />
          </StatRow>
          <RunStatus running={running} pausedText={`${view.finished ? "Spread has stopped" : "Paused"} at step ${view.step}: ${(share * 100).toFixed(0)}% adopted`} />
          {view.finished ? <p className="text-xs text-muted">No one else will adopt: every non-adopter is below its threshold. Reset to draw new seeds and thresholds.</p> : null}
          <div className="grid gap-4 [&>*]:min-w-0 md:grid-cols-2">
            <SeriesChart
              title="Adoption over time"
              label="Line chart of the share of adopters per step."
              data={view.history}
              xKey="step"
              series={[{ key: "adopters", name: "Adopters", color: COLORS.accent }]}
              yDomain={[0, 1]}
              yFormat={(v) => `${Math.round(v * 100)}%`}
            />
            <SeriesChart
              title="Final adoption vs mean threshold"
              label={`Line chart of the final share of adopters against the mean threshold on this network, averaged over ${SWEEP_TRIALS} draws of seeds and thresholds.`}
              data={sweep}
              xKey="mean"
              xLabel="Mean threshold"
              series={[{ key: "adopters", name: "Final adopters", color: COLORS.accent2 }]}
              xDomain={[0, 0.4]}
              yDomain={[0, 1]}
              referenceX={{ value: config.mean, label: "current" }}
              yFormat={(v) => `${Math.round(v * 100)}%`}
            />
          </div>
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={advance} onReset={() => restart()} startDisabled={view.finished} />
            <p className="text-xs text-muted">Reset keeps the network and draws new initial adopters and thresholds.</p>
          </ControlGroup>
          <ControlGroup title="Adoption">
            <Slider label="Mean threshold" value={config.mean} min={0} max={0.5} step={0.01} onChange={(mean) => patch({ mean })} format={(v) => v.toFixed(2)} hint="Share of neighbours who must have adopted before a person adopts." />
            <Slider label="Threshold spread" value={config.sd} min={0} max={0.3} step={0.01} onChange={(sd) => patch({ sd })} format={(v) => v.toFixed(2)} hint="Standard deviation across people; thresholds are clipped to [0, 1]." />
            <Slider label="Initial adopters" value={config.seeds} min={1} max={20} onChange={(seeds) => patch({ seeds })} />
          </ControlGroup>
          <ControlGroup title="Network">
            <Select label="Network model" value={model} onChange={(e) => { const m = e.target.value as NetworkModel; setModel(m); regenerate(m); }}>
              <option value="erdos-renyi">Random (Erdős–Rényi)</option>
              <option value="watts-strogatz">Small world (Watts–Strogatz)</option>
              <option value="barabasi-albert">Preferential attachment (Barabási–Albert)</option>
            </Select>
            <Slider label="People" value={nodes} min={30} max={300} step={10} onChange={(v) => { setNodes(v); regenerate(model, v); }} />
            <Slider label="Mean degree (target)" value={degree} min={2} max={16} onChange={(v) => { setDegree(v); regenerate(model, nodes, v); }} />
            <Button size="sm" data-testid="sim-generate" onClick={() => regenerate()}>
              <Network aria-hidden /> Generate network
            </Button>
          </ControlGroup>
        </>
      }
    />
  );
}

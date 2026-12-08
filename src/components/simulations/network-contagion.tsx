"use client";

import { useEffect, useRef, useState } from "react";
import { Network } from "lucide-react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import {
  countSIR, edgeList, generateNetwork, INFECTED, layoutNetwork, meanDegreeOf, seedInfections, stepSIR, SUSCEPTIBLE, WS_REWIRE_PROBABILITY,
  type Adjacency, type Layout, type NetworkModel,
} from "@/lib/simulations/contagion";
import { mulberry32 } from "@/lib/simulations/rng";
import { canvasClass, ControlGroup, Panel, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, useAnimationLoop, useCanvasSize, useRunState } from "./use-simulation";

const STEPS_PER_SECOND = 4;
const HISTORY_LIMIT = 600;
const STATE_COLORS = [COLORS.accent2, COLORS.infected, COLORS.muted] as const;

interface NetworkConfig {
  model: NetworkModel;
  nodes: number;
  meanDegree: number;
  seeds: number;
}

interface Point {
  step: number;
  susceptible: number;
  infected: number;
  recovered: number;
}

interface Sim {
  seed: number;
  adjacency: Adjacency;
  edges: [number, number][];
  layout: Layout;
  states: Uint8Array;
  step: number;
  history: Point[];
}

function seedStates(sim: Pick<Sim, "seed" | "adjacency">, seeds: number, attempt: number): Pick<Sim, "states" | "step" | "history"> {
  const states = seedInfections(sim.adjacency.length, seeds, mulberry32(sim.seed + 101 + attempt * 7919));
  return { states, step: 0, history: [{ step: 0, ...countSIR(states) }] };
}

function generate(config: NetworkConfig, seed: number): Sim {
  const rng = mulberry32(seed);
  const adjacency = generateNetwork(config.model, config.nodes, config.meanDegree, rng);
  const base = { seed, adjacency, edges: edgeList(adjacency), layout: layoutNetwork(adjacency, rng) };
  return { ...base, ...seedStates(base, config.seeds, 0) };
}

/** Pure in (sim, beta, gamma): the random stream for a step is derived from the network seed and the step number. */
function advance(sim: Sim, beta: number, gamma: number): Sim {
  const step = sim.step + 1;
  const states = stepSIR(sim.states, sim.adjacency, beta, gamma, mulberry32(sim.seed ^ Math.imul(step, 0x9e3779b1)));
  return { ...sim, states, step, history: [...sim.history, { step, ...countSIR(states) }].slice(-HISTORY_LIMIT) };
}

const DEFAULT_CONFIG: NetworkConfig = { model: "watts-strogatz", nodes: 120, meanDegree: 4, seeds: 2 };
const MODEL_NOTES: Record<NetworkModel, string> = {
  "erdos-renyi": "Random graph: every pair of nodes is linked independently with the same probability.",
  "watts-strogatz": `Small world: a ring lattice in which each edge is rewired to a random node with probability ${WS_REWIRE_PROBABILITY}.`,
  "barabasi-albert": "Preferential attachment: nodes are added one at a time and link to existing nodes in proportion to their degree.",
};

export default function NetworkContagion() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [config, setConfig] = useState<NetworkConfig>(DEFAULT_CONFIG);
  const [sim, setSim] = useState<Sim>(() => generate(DEFAULT_CONFIG, 2024));
  const [beta, setBeta] = useState(0.25);
  const [gamma, setGamma] = useState(0.1);
  const [running, setRunning] = useRunState(false);
  const size = useCanvasSize(canvasRef);
  const accumulator = useRef(0);
  const attempts = useRef(0);

  const counts = countSIR(sim.states);
  const finished = counts.infected === 0;

  const stepOnce = () => {
    if (finished) {
      setRunning(false);
      return;
    }
    setSim(advance(sim, beta, gamma));
  };

  useAnimationLoop((dt) => {
    accumulator.current += dt;
    const interval = 1000 / STEPS_PER_SECOND;
    if (accumulator.current < interval) return;
    accumulator.current %= interval;
    stepOnce();
  }, running);

  useEffect(() => {
    const ctx = context2d(canvasRef.current);
    const { width: w, height: h } = size;
    if (!ctx || w === 0) return;
    const pad = 16;
    const X = (i: number) => pad + sim.layout.x[i]! * (w - 2 * pad);
    const Y = (i: number) => pad + sim.layout.y[i]! * (h - 2 * pad);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (const [a, b] of sim.edges) {
      const active = (sim.states[a] === INFECTED && sim.states[b] === SUSCEPTIBLE) || (sim.states[b] === INFECTED && sim.states[a] === SUSCEPTIBLE);
      ctx.strokeStyle = active ? COLORS.infected : COLORS.line;
      ctx.globalAlpha = active ? 0.7 : 0.9;
      ctx.beginPath();
      ctx.moveTo(X(a), Y(a));
      ctx.lineTo(X(b), Y(b));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const n = sim.adjacency.length;
    const radius = n <= 80 ? 5 : n <= 160 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = STATE_COLORS[sim.states[i] ?? 0] ?? COLORS.muted;
      ctx.beginPath();
      ctx.arc(X(i), Y(i), sim.states[i] === INFECTED ? radius + 1 : radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.bg;
      ctx.stroke();
    }
  }, [sim, size]);

  const regenerate = (next: NetworkConfig) => {
    setRunning(false);
    setConfig(next);
    setSim(generate(next, (Math.random() * 2 ** 31) | 0));
  };
  const reseed = (seeds: number) => {
    setRunning(false);
    setConfig({ ...config, seeds });
    attempts.current++;
    setSim({ ...sim, ...seedStates(sim, seeds, attempts.current) });
  };

  const total = sim.adjacency.length;
  const everInfected = total - counts.susceptible;

  return (
    <SimulationFrame
      slug="network-contagion"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Contact network of ${total} nodes at time step ${sim.step}: ${counts.susceptible} susceptible, ${counts.infected} infected, ${counts.recovered} recovered.`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] sm:aspect-[16/10]`}
          />
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
            {(["Susceptible", "Infected", "Recovered"] as const).map((label, i) => (
              <li key={label} className="flex items-center gap-1.5">
                <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: STATE_COLORS[i] }} />
                {label}
              </li>
            ))}
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-0.5 w-4" style={{ background: COLORS.infected }} />
              Edge that can transmit this step
            </li>
          </ul>
          <StatRow>
            <Stat label="Time step" value={<span>Step {sim.step}</span>} testId="sim-counter" />
            <Stat label="Susceptible" value={counts.susceptible} color={STATE_COLORS[0]} testId="sim-susceptible" />
            <Stat label="Infected" value={counts.infected} color={STATE_COLORS[1]} testId="sim-infected" />
            <Stat label="Recovered" value={counts.recovered} color={STATE_COLORS[2]} testId="sim-recovered" />
          </StatRow>
          <RunStatus
            running={running}
            pausedText={`${finished ? "Outbreak over" : "Paused"} at step ${sim.step}: ${counts.susceptible} susceptible, ${counts.infected} infected, ${counts.recovered} recovered`}
          />
          <p className="text-xs text-muted">
            {finished
              ? `No infected nodes remain. ${everInfected} of ${total} nodes (${((everInfected / total) * 100).toFixed(0)}%) were infected in this run.`
              : `Generated network: ${total} nodes, ${sim.edges.length} edges, mean degree ${meanDegreeOf(sim.adjacency).toFixed(2)}.`}
          </p>
          <Panel title="Population by state over time">
            <div className="h-48" role="img" aria-label={`Line chart of susceptible, infected and recovered counts up to step ${sim.step}.`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sim.history} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke={COLORS.line} strokeDasharray="2 4" />
                  <XAxis dataKey="step" type="number" domain={[0, "dataMax"]} stroke={COLORS.muted} tick={{ fontSize: 10 }} allowDecimals={false} />
                  <YAxis stroke={COLORS.muted} tick={{ fontSize: 10 }} allowDecimals={false} domain={[0, total]} />
                  <Tooltip contentStyle={{ background: COLORS.panel, border: `1px solid ${COLORS.line}`, fontSize: 12 }} labelFormatter={(s) => `Step ${s}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="susceptible" name="Susceptible" stroke={STATE_COLORS[0]} dot={false} strokeWidth={1.5} isAnimationActive={false} />
                  <Line type="monotone" dataKey="infected" name="Infected" stroke={STATE_COLORS[1]} dot={false} strokeWidth={1.5} isAnimationActive={false} />
                  <Line type="monotone" dataKey="recovered" name="Recovered" stroke={STATE_COLORS[2]} dot={false} strokeWidth={1.5} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={stepOnce} onReset={() => reseed(config.seeds)} startDisabled={finished} />
            <p className="text-xs text-muted">Reset keeps the network and places new initial infections. The run stops when no infected nodes remain.</p>
          </ControlGroup>
          <ControlGroup title="Network">
            <Select label="Network model" value={config.model} onChange={(e) => regenerate({ ...config, model: e.target.value as NetworkModel })}>
              <option value="erdos-renyi">Random (Erdős–Rényi)</option>
              <option value="watts-strogatz">Small world (Watts–Strogatz)</option>
              <option value="barabasi-albert">Preferential attachment (Barabási–Albert)</option>
            </Select>
            <p className="text-xs text-muted">{MODEL_NOTES[config.model]}</p>
            <Slider label="Nodes" value={config.nodes} min={30} max={300} step={10} onChange={(nodes) => regenerate({ ...config, nodes })} />
            <Slider label="Mean degree (target)" value={config.meanDegree} min={2} max={10} onChange={(meanDegree) => regenerate({ ...config, meanDegree })} />
            <Button size="sm" data-testid="sim-generate" onClick={() => regenerate(config)}>
              <Network aria-hidden /> Generate network
            </Button>
          </ControlGroup>
          <ControlGroup title="Epidemic">
            <Slider label="Transmission rate β" value={beta} min={0} max={1} step={0.01} onChange={setBeta} format={(v) => v.toFixed(2)} hint="Per edge, per step." />
            <Slider label="Recovery rate γ" value={gamma} min={0.01} max={1} step={0.01} onChange={setGamma} format={(v) => v.toFixed(2)} hint="Per infected node, per step." />
            <Slider label="Initial infections" value={config.seeds} min={1} max={10} onChange={reseed} />
          </ControlGroup>
        </>
      }
    />
  );
}

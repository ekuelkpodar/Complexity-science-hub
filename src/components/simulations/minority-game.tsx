"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { alpha, createMinorityGame, playRound, volatility, type MinorityGameState } from "@/lib/simulations/minority-game";
import { mulberry32, type Rng } from "@/lib/simulations/rng";
import { SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, randomSeed, useAnimationLoop, useCanvasSize, useMutableSim, useRunState } from "./use-simulation";

const WINDOW = 500;
const BARS = 160;
const SWEEP_MEMORIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

interface Sim {
  game: MinorityGameState;
  rng: Rng;
}

function makeSim(agents: number, memory: number, strategies: number, seed: number): Sim {
  return { game: createMinorityGame(agents, memory, strategies, mulberry32(seed)), rng: mulberry32(seed + 1) };
}

function sweep(agents: number, strategies: number) {
  return SWEEP_MEMORIES.map((m) => {
    const sim = makeSim(agents, m, strategies, 4242 + m);
    for (let t = 0; t < 2500; t++) playRound(sim.game, sim.rng);
    return { alpha: alpha(m, sim.game.agents), sigma: volatility(sim.game.attendance.slice(500), sim.game.agents) };
  });
}

export default function MinorityGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const carry = useRef(0);
  const [agents, setAgents] = useState(101);
  const [memory, setMemory] = useState(3);
  const [strategies, setStrategies] = useState(2);
  const [rate, setRate] = useState(40);
  const { get, view, publish, replace } = useMutableSim(
    () => makeSim(101, 3, 2, 1997),
    (s) => ({ round: s.game.round, agents: s.game.agents, sigma: volatility(s.game.attendance.slice(-WINDOW), s.game.agents), last: s.game.attendance[s.game.attendance.length - 1] ?? 0 }),
  );
  const [running, setRunning] = useRunState(true);
  const size = useCanvasSize(canvasRef);
  const curve = useMemo(() => sweep(agents, strategies), [agents, strategies]);
  const a = alpha(memory, view.agents);

  const play = (rounds: number) => {
    const sim = get();
    for (let i = 0; i < rounds; i++) playRound(sim.game, sim.rng);
    if (sim.game.attendance.length > 4 * WINDOW) sim.game.attendance.splice(0, sim.game.attendance.length - 2 * WINDOW);
    publish();
  };
  useAnimationLoop((dt) => {
    carry.current += (rate * dt) / 1000;
    const rounds = Math.floor(carry.current);
    if (rounds < 1) return;
    carry.current -= rounds;
    play(Math.min(rounds, 200));
  }, running);

  useEffect(() => {
    const { game } = get();
    const ctx = context2d(canvasRef.current);
    const { width: w, height: h } = size;
    if (!ctx || w === 0) return;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    const chartH = h * 0.55;
    const mid = chartH / 2 + 6;
    const amp = chartH / 2 - 8;
    const recent = game.attendance.slice(-BARS);
    const scale = Math.max(Math.sqrt(game.agents) * 3, ...recent.map(Math.abs), 1);
    const barW = (w - 16) / BARS;
    ctx.strokeStyle = COLORS.line;
    ctx.beginPath();
    ctx.moveTo(8, mid);
    ctx.lineTo(w - 8, mid);
    ctx.stroke();
    // ±√N: the typical size of A(t) if every agent chose at random.
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(8, mid - (Math.sqrt(game.agents) / scale) * amp);
    ctx.lineTo(w - 8, mid - (Math.sqrt(game.agents) / scale) * amp);
    ctx.moveTo(8, mid + (Math.sqrt(game.agents) / scale) * amp);
    ctx.lineTo(w - 8, mid + (Math.sqrt(game.agents) / scale) * amp);
    ctx.stroke();
    ctx.setLineDash([]);
    recent.forEach((A, i) => {
      ctx.fillStyle = A > 0 ? COLORS.accent : COLORS.warn;
      const y = mid - (A / scale) * amp;
      ctx.fillRect(8 + i * barW, Math.min(mid, y), Math.max(barW - 1, 1), Math.abs(mid - y));
    });
    ctx.fillStyle = COLORS.muted;
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillText(`attendance A(t), last ${recent.length} rounds`, 10, 14);
    // Agents' last actions.
    const top = chartH + 14;
    const cols = Math.ceil(Math.sqrt((game.agents * (w - 16)) / (h - top - 8)));
    const rows = Math.ceil(game.agents / cols);
    const cell = Math.min((w - 16) / cols, (h - top - 8) / rows);
    for (let i = 0; i < game.agents; i++) {
      ctx.fillStyle = game.lastActions[i] === 1 ? COLORS.accent : game.lastActions[i] === -1 ? COLORS.warn : COLORS.line;
      ctx.fillRect(8 + (i % cols) * cell, top + Math.floor(i / cols) * cell, Math.max(cell - 1, 1), Math.max(cell - 1, 1));
    }
  });

  const restart = (n = agents, m = memory, s = strategies) => replace(makeSim(n, m, s, randomSeed()));

  return (
    <SimulationFrame
      slug="minority-game"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Minority game with ${view.agents} agents and memory ${memory} after ${view.round} rounds. Bars show the recent attendance, buyers minus sellers; squares show each agent's last action. Volatility σ²/N = ${view.sigma.toFixed(2)}.`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] sm:aspect-[16/10]`}
          />
          <SwatchLegend
            items={[
              { label: "Buy (+1) / more buyers", color: COLORS.accent, shape: "square" },
              { label: "Sell (−1) / more sellers", color: COLORS.warn, shape: "square" },
              { label: "±√N: typical size if agents chose at random (dashed)", color: COLORS.line, shape: "line" },
            ]}
          />
          <StatRow>
            <Stat label="Round" value={<span>Round {view.round}</span>} testId="sim-counter" />
            <Stat label="σ² / N" value={view.sigma.toFixed(3)} color={COLORS.accent} testId="sim-volatility" />
            <Stat label="α = 2^M / N" value={a.toFixed(3)} />
            <Stat label="Last A(t)" value={view.last} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused at round ${view.round}; volatility ${view.sigma.toFixed(2)}`} />
          <p className="text-xs text-muted">
            σ²/N is measured over the last {Math.min(WINDOW, view.round)} rounds. A value of 1 is what independent coin-flipping agents would produce; below 1 the agents
            coordinate better than chance, above 1 they herd.
          </p>
          <SeriesChart
            title={`Volatility against α (N = ${view.agents}, S = ${strategies})`}
            label={`Chart of σ²/N against α = 2^M/N on a log scale for memories 1 to 12, one run each of 2,500 rounds (first 500 discarded). Current α is ${a.toFixed(3)}.`}
            data={curve}
            xKey="alpha"
            xLabel="α ="
            series={[{ key: "sigma", name: "σ² / N", color: COLORS.accent }]}
            xScale="log"
            yScale="log"
            xDomain={["auto", "auto"]}
            yDomain={["auto", "auto"]}
            referenceX={{ value: a, label: "current" }}
            referenceY={{ value: 1, label: "random" }}
            xFormat={(v) => (v < 0.1 ? v.toFixed(3) : v.toFixed(1))}
            yFormat={(v) => v.toFixed(2)}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={() => play(1)} onReset={() => restart()} />
            <Slider label="Speed" value={rate} min={1} max={400} onChange={setRate} format={(v) => `${v} rounds/s`} />
          </ControlGroup>
          <ControlGroup title="Agents">
            <Slider label="Agents N" value={agents} min={51} max={501} step={10} onChange={(v) => { setAgents(v); restart(v); }} hint="Always odd, so there is always a minority." />
            <Slider label="Memory M" value={memory} min={1} max={12} onChange={(v) => { setMemory(v); restart(agents, v); }} hint="Number of past outcomes each strategy looks at." />
            <Slider label="Strategies per agent S" value={strategies} min={2} max={6} onChange={(v) => { setStrategies(v); restart(agents, memory, v); }} />
          </ControlGroup>
        </>
      }
    />
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_LV, lvEquilibrium, lvStep, type LVParams, type LVState } from "@/lib/simulations/lotka-volterra";
import { pushLimited, SeriesChart, SwatchLegend } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, useAnimationLoop, useCanvasSize, useMutableSim, useRunState } from "./use-simulation";

const DT = 0.005;
const STEPS_PER_FRAME = 4;
const SAMPLE_EVERY = 10;
const TRAIL_LIMIT = 3000;
const HISTORY_LIMIT = 500;

interface Sim {
  state: LVState;
  step: number;
  trail: LVState[];
  history: { t: number; prey: number; predators: number }[];
}

function makeSim(start: LVState): Sim {
  return { state: start, step: 0, trail: [start], history: [{ t: 0, prey: start[0], predators: start[1] }] };
}

const round2 = (v: number) => Math.round(v * 100) / 100;

export default function PredatorPrey() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [params, setParams] = useState<LVParams>(DEFAULT_LV);
  const [start, setStart] = useState<LVState>([10, 5]);
  const { get, view, publish, replace } = useMutableSim(
    () => makeSim([10, 5]),
    (s) => ({ step: s.step, prey: s.state[0], predators: s.state[1], history: s.history }),
  );
  const [running, setRunning] = useRunState(true);
  const size = useCanvasSize(canvasRef);

  const advance = (steps: number) => {
    const sim = get();
    for (let i = 0; i < steps; i++) {
      sim.state = lvStep(sim.state, params, DT);
      sim.step++;
      if (sim.step % SAMPLE_EVERY === 0) {
        sim.trail.push(sim.state);
        if (sim.trail.length > TRAIL_LIMIT) sim.trail.splice(0, sim.trail.length - TRAIL_LIMIT);
        sim.history = pushLimited(sim.history, { t: round2(sim.step * DT), prey: round2(sim.state[0]), predators: round2(sim.state[1]) }, HISTORY_LIMIT);
      }
    }
    publish();
  };
  useAnimationLoop(() => advance(STEPS_PER_FRAME), running);

  const eq = lvEquilibrium(params);

  useEffect(() => {
    const sim = get();
    const ctx = context2d(canvasRef.current);
    const { width: w, height: h } = size;
    if (!ctx || w === 0) return;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    const pad = { l: 44, r: 14, t: 14, b: 32 };
    let maxX = eq[0] * 1.2;
    let maxY = eq[1] * 1.2;
    for (const [x, y] of sim.trail) {
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    maxX *= 1.08;
    maxY *= 1.08;
    const X = (v: number) => pad.l + (v / maxX) * (w - pad.l - pad.r);
    const Y = (v: number) => h - pad.b - (v / maxY) * (h - pad.t - pad.b);
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.l, pad.t, w - pad.l - pad.r, h - pad.t - pad.b);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "10px ui-monospace, monospace";
    for (let k = 0; k <= 4; k++) {
      const vx = (maxX * k) / 4;
      const vy = (maxY * k) / 4;
      ctx.fillText(vx.toFixed(0), X(vx) - 6, h - pad.b + 12);
      ctx.fillText(vy.toFixed(0), 6, Y(vy) + 3);
    }
    ctx.fillText("prey x →", w - pad.r - 54, h - 6);
    ctx.save();
    ctx.translate(12, pad.t + 64);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("predators y →", 0, 0);
    ctx.restore();
    // Nullclines: x = γ/δ (predators stationary) and y = α/β (prey stationary).
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = COLORS.line;
    ctx.beginPath();
    ctx.moveTo(X(eq[0]), pad.t);
    ctx.lineTo(X(eq[0]), h - pad.b);
    ctx.moveTo(pad.l, Y(eq[1]));
    ctx.lineTo(w - pad.r, Y(eq[1]));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = COLORS.accent2;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    sim.trail.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(X(x), Y(y)) : ctx.lineTo(X(x), Y(y))));
    ctx.stroke();
    ctx.fillStyle = COLORS.warn;
    ctx.beginPath();
    ctx.arc(X(eq[0]), Y(eq[1]), 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.accent;
    ctx.beginPath();
    ctx.arc(X(sim.state[0]), Y(sim.state[1]), 5, 0, Math.PI * 2);
    ctx.fill();
  });

  const restart = (s: LVState) => replace(makeSim(s));
  const patch = (p: Partial<LVParams>) => {
    setParams({ ...params, ...p });
    const sim = get();
    sim.trail = [sim.state];
    publish();
  };

  return (
    <SimulationFrame
      slug="predator-prey"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Phase plane of prey against predators. Current populations: ${view.prey.toFixed(1)} prey and ${view.predators.toFixed(1)} predators; the coexistence equilibrium is at ${eq[0].toFixed(1)} prey and ${eq[1].toFixed(1)} predators.`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] sm:aspect-[16/10]`}
          />
          <SwatchLegend
            items={[
              { label: "Trajectory", color: COLORS.accent2, shape: "line" },
              { label: "Current state", color: COLORS.accent },
              { label: "Equilibrium (γ/δ, α/β)", color: COLORS.warn },
              { label: "Nullclines (dashed)", color: COLORS.line, shape: "line" },
            ]}
          />
          <StatRow>
            <Stat label="Time step" value={<span>Step {view.step}</span>} testId="sim-counter" />
            <Stat label="Time t" value={(view.step * DT).toFixed(1)} />
            <Stat label="Prey x" value={view.prey.toFixed(1)} color={COLORS.accent2} />
            <Stat label="Predators y" value={view.predators.toFixed(1)} color={COLORS.infected} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused at t = ${(view.step * DT).toFixed(1)}: ${view.prey.toFixed(1)} prey, ${view.predators.toFixed(1)} predators`} />
          <SeriesChart
            title="Populations over time"
            label="Line chart of prey and predator populations over time."
            data={view.history}
            xKey="t"
            xLabel="t ="
            series={[
              { key: "prey", name: "Prey", color: COLORS.accent2 },
              { key: "predators", name: "Predators", color: COLORS.infected },
            ]}
            yDomain={[0, "auto"]}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={() => advance(SAMPLE_EVERY)} onReset={() => restart(start)} />
            <p className="text-xs text-muted">Step advances {SAMPLE_EVERY} integration steps (Δt = {DT}). Changing a rate continues from the current populations and clears the trail.</p>
          </ControlGroup>
          <ControlGroup title="Rates">
            <Slider label="Prey growth α" value={params.alpha} min={0.1} max={3} step={0.05} onChange={(alpha) => patch({ alpha })} format={(v) => v.toFixed(2)} />
            <Slider label="Predation β" value={params.beta} min={0.01} max={0.5} step={0.005} onChange={(beta) => patch({ beta })} format={(v) => v.toFixed(3)} />
            <Slider label="Predator gain δ" value={params.delta} min={0.01} max={0.5} step={0.005} onChange={(delta) => patch({ delta })} format={(v) => v.toFixed(3)} />
            <Slider label="Predator death γ" value={params.gamma} min={0.1} max={3} step={0.05} onChange={(gamma) => patch({ gamma })} format={(v) => v.toFixed(2)} />
          </ControlGroup>
          <ControlGroup title="Initial populations">
            <Slider label="Prey x₀" value={start[0]} min={1} max={60} onChange={(x) => { setStart([x, start[1]]); restart([x, start[1]]); }} />
            <Slider label="Predators y₀" value={start[1]} min={1} max={40} onChange={(y) => { setStart([start[0], y]); restart([start[0], y]); }} />
            <p className="text-xs text-muted">Starting exactly at the equilibrium gives constant populations; any other start gives a closed cycle around it.</p>
          </ControlGroup>
        </>
      }
    />
  );
}

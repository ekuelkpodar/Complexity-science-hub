"use client";

import { useEffect, useRef, useState } from "react";
import { CLASSIC_LORENZ, distance, isFiniteState, LORENZ_DT, rk4Step, type LorenzParams, type Vec3 } from "@/lib/simulations/lorenz";
import { canvasClass, ControlGroup, Panel, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, useAnimationLoop, useCanvasSize, useRunState } from "./use-simulation";

const STEPS_PER_FRAME = 5;
const TRAIL_POINTS = 3500;
const SAMPLE_EVERY = 4;
const MAX_SAMPLES = 6000;

interface Config extends LorenzParams {
  x0: number;
  y0: number;
  z0: number;
  /** Base-10 exponent of the offset added to x0 for the second trajectory. */
  exponent: number;
}

const DEFAULTS: Config = { ...CLASSIC_LORENZ, x0: 1, y0: 1, z0: 1, exponent: -8 };

interface Sim {
  a: Vec3;
  b: Vec3;
  steps: number;
  trailA: number[];
  trailB: number[];
  sepTime: number[];
  sepLog: number[];
}

function makeSim(c: Config): Sim {
  const a: Vec3 = [c.x0, c.y0, c.z0];
  const b: Vec3 = [c.x0 + 10 ** c.exponent, c.y0, c.z0];
  return { a, b, steps: 0, trailA: [...a], trailB: [...b], sepTime: [0], sepLog: [Math.log10(distance(a, b))] };
}

function pushTrail(trail: number[], s: Vec3) {
  trail.push(s[0], s[1], s[2]);
  if (trail.length > TRAIL_POINTS * 3) trail.splice(0, trail.length - TRAIL_POINTS * 3);
}

function advance(sim: Sim, params: LorenzParams, steps: number): boolean {
  for (let i = 0; i < steps; i++) {
    sim.a = rk4Step(sim.a, params, LORENZ_DT);
    sim.b = rk4Step(sim.b, params, LORENZ_DT);
    sim.steps++;
    if (!isFiniteState(sim.a) || !isFiniteState(sim.b)) return false;
    pushTrail(sim.trailA, sim.a);
    pushTrail(sim.trailB, sim.b);
    if (sim.steps % SAMPLE_EVERY === 0) {
      sim.sepTime.push(sim.steps * LORENZ_DT);
      sim.sepLog.push(Math.log10(Math.max(distance(sim.a, sim.b), 1e-16)));
      if (sim.sepTime.length > MAX_SAMPLES) {
        sim.sepTime.splice(0, MAX_SAMPLES / 2);
        sim.sepLog.splice(0, MAX_SAMPLES / 2);
      }
    }
  }
  return true;
}

const formatExp = (e: number) => `1e${e}`;

export default function LorenzAttractor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const plotRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<Sim | null>(null);
  const view = useRef({ yaw: 0.6, pitch: 0.25 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [config, setConfig] = useState<Config>(DEFAULTS);
  const [running, setRunning] = useRunState(true);
  const [readout, setReadout] = useState({ steps: 0, separation: 10 ** DEFAULTS.exponent, diverged: false });

  const getSim = () => (simRef.current ??= makeSim(config));

  const draw = () => {
    const sim = getSim();
    const canvas = canvasRef.current;
    const ctx = context2d(canvas);
    if (ctx && canvas) {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const extent = 62 * Math.max(1, config.rho / 28);
      const scale = Math.min(w, h) / extent;
      const zc = Math.max(config.rho - 3, 0);
      const { yaw, pitch } = view.current;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const px = (x: number, y: number) => w / 2 + (x * cy - y * sy) * scale;
      const py = (x: number, y: number, z: number) => h / 2 - ((z - zc) * cp + (x * sy + y * cy) * sp) * scale;
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, w, h);
      // Axes through the centre of the view.
      ctx.lineWidth = 1;
      ctx.strokeStyle = COLORS.line;
      ctx.fillStyle = COLORS.muted;
      ctx.font = "10px ui-monospace, monospace";
      const axes: [string, Vec3][] = [["x", [22, 0, zc]], ["y", [0, 22, zc]], ["z", [0, 0, zc + 22]]];
      for (const [name, end] of axes) {
        ctx.beginPath();
        ctx.moveTo(px(0, 0), py(0, 0, zc));
        ctx.lineTo(px(end[0], end[1]), py(end[0], end[1], end[2]));
        ctx.stroke();
        ctx.fillText(name, px(end[0], end[1]) + 3, py(end[0], end[1], end[2]) - 3);
      }
      const trails: [number[], string, Vec3][] = [[sim.trailB, COLORS.warn, sim.b], [sim.trailA, COLORS.accent, sim.a]];
      for (const [trail, color, head] of trails) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let i = 0; i < trail.length; i += 3) {
          const X = px(trail[i]!, trail[i + 1]!);
          const Y = py(trail[i]!, trail[i + 1]!, trail[i + 2]!);
          if (i === 0) ctx.moveTo(X, Y);
          else ctx.lineTo(X, Y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (isFiniteState(head)) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(px(head[0], head[1]), py(head[0], head[1], head[2]), 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    const plot = plotRef.current;
    const pctx = context2d(plot);
    if (pctx && plot) {
      const w = plot.clientWidth;
      const h = plot.clientHeight;
      const left = 34;
      const bottom = 16;
      const top = 6;
      const minLog = -9;
      const maxLog = 2;
      const t0 = sim.sepTime[0] ?? 0;
      const t1 = Math.max(sim.steps * LORENZ_DT, t0 + 20);
      const X = (t: number) => left + ((t - t0) / (t1 - t0)) * (w - left - 6);
      const Y = (v: number) => top + (1 - (Math.min(maxLog, Math.max(minLog, v)) - minLog) / (maxLog - minLog)) * (h - top - bottom);
      pctx.fillStyle = COLORS.bg;
      pctx.fillRect(0, 0, w, h);
      pctx.font = "10px ui-monospace, monospace";
      pctx.fillStyle = COLORS.muted;
      pctx.strokeStyle = COLORS.line;
      pctx.lineWidth = 1;
      for (let v = -8; v <= 2; v += 2) {
        pctx.beginPath();
        pctx.moveTo(left, Y(v) + 0.5);
        pctx.lineTo(w - 6, Y(v) + 0.5);
        pctx.stroke();
        pctx.fillText(`1e${v}`, 2, Y(v) + 3);
      }
      pctx.fillText(`t = ${t0.toFixed(0)}`, left, h - 3);
      const endLabel = `t = ${t1.toFixed(0)}`;
      pctx.fillText(endLabel, w - 8 - pctx.measureText(endLabel).width, h - 3);
      pctx.strokeStyle = COLORS.accent2;
      pctx.lineWidth = 1.4;
      pctx.beginPath();
      for (let i = 0; i < sim.sepTime.length; i++) {
        const x = X(sim.sepTime[i]!);
        const y = Y(sim.sepLog[i]!);
        if (i === 0) pctx.moveTo(x, y);
        else pctx.lineTo(x, y);
      }
      pctx.stroke();
    }
  };

  useCanvasSize(canvasRef, draw);
  useCanvasSize(plotRef, draw);
  useEffect(draw);

  const sync = (sim: Sim, diverged: boolean) => setReadout({ steps: sim.steps, separation: distance(sim.a, sim.b), diverged });

  const stepOnce = (steps: number) => {
    const sim = getSim();
    const ok = advance(sim, config, steps);
    if (!ok) setRunning(false);
    sync(sim, !ok);
  };

  useAnimationLoop(() => stepOnce(STEPS_PER_FRAME), running);

  const restart = (next: Config) => {
    const sim = makeSim(next);
    simRef.current = sim;
    setConfig(next);
    sync(sim, false);
  };
  const update = (patch: Partial<Config>) => restart({ ...config, ...patch });

  const time = readout.steps * LORENZ_DT;
  const separationText = Number.isFinite(readout.separation) ? readout.separation.toExponential(2) : "—";

  return (
    <SimulationFrame
      slug="lorenz-attractor"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Lorenz trajectories projected to two dimensions at time ${time.toFixed(2)}; two trajectories that started ${formatExp(config.exponent)} apart are now ${separationText} apart. Drag to rotate.`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] cursor-grab active:cursor-grabbing`}
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              view.current.yaw += (e.clientX - drag.current.x) * 0.008;
              view.current.pitch = Math.max(-1.5, Math.min(1.5, view.current.pitch + (e.clientY - drag.current.y) * 0.008));
              drag.current = { x: e.clientX, y: e.clientY };
              draw();
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          />
          <StatRow>
            <Stat label="Time" value={<span>t = {time.toFixed(2)} (step {readout.steps})</span>} testId="sim-counter" />
            <Stat label="Trajectory A" value="x₀" color={COLORS.accent} />
            <Stat label="Trajectory B" value={`x₀ + ${formatExp(config.exponent)}`} color={COLORS.warn} />
            <Stat label="Separation |A − B|" value={separationText} color={COLORS.accent2} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused at time ${time.toFixed(2)}; separation ${separationText}`} />
          {readout.diverged ? (
            <p role="alert" className="rounded-md border border-warn/50 px-3 py-2 text-sm text-warn">
              The numerical solution left the representable range for these parameters. Press Restart or change a parameter.
            </p>
          ) : null}
          <Panel title="Separation between the two trajectories (log scale)">
            <canvas
              ref={plotRef}
              role="img"
              aria-label={`Separation between the two trajectories over time on a logarithmic axis; currently ${separationText}.`}
              className="block h-40 w-full rounded border border-line bg-bg"
            />
            <p className="mt-2 text-xs text-muted">
              A straight rising line on this logarithmic axis is exponential growth. The curve flattens once the separation is as large as the attractor.
            </p>
          </Panel>
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons
              running={running}
              onToggle={() => setRunning(!running)}
              onStep={() => stepOnce(STEPS_PER_FRAME)}
              onReset={() => restart(config)}
              resetLabel="Restart"
              startDisabled={readout.diverged}
            />
            <p className="text-xs text-muted">Drag the plot to rotate the projection. Arrow keys on a focused slider change it in single steps.</p>
          </ControlGroup>
          <ControlGroup title="Parameters">
            <Slider label="Sigma (σ)" value={config.sigma} min={0} max={30} step={0.1} onChange={(sigma) => update({ sigma })} format={(v) => v.toFixed(1)} />
            <Slider label="Rho (ρ)" value={config.rho} min={0} max={60} step={0.1} onChange={(rho) => update({ rho })} format={(v) => v.toFixed(1)} />
            <Slider label="Beta (β)" value={config.beta} min={0.1} max={6} step={0.01} onChange={(beta) => update({ beta })} format={(v) => v.toFixed(2)} />
            <button type="button" className="text-xs text-accent underline underline-offset-4" onClick={() => update(CLASSIC_LORENZ)}>
              Use classic values (σ = 10, ρ = 28, β = 8/3)
            </button>
          </ControlGroup>
          <ControlGroup title="Initial condition">
            <Slider label="x₀" value={config.x0} min={-20} max={40} step={0.5} onChange={(x0) => update({ x0 })} format={(v) => v.toFixed(1)} />
            <Slider label="y₀" value={config.y0} min={-20} max={40} step={0.5} onChange={(y0) => update({ y0 })} format={(v) => v.toFixed(1)} />
            <Slider label="z₀" value={config.z0} min={-20} max={40} step={0.5} onChange={(z0) => update({ z0 })} format={(v) => v.toFixed(1)} />
            <Slider
              label="Perturbation of x₀ for trajectory B"
              value={config.exponent}
              min={-8}
              max={-1}
              onChange={(exponent) => update({ exponent })}
              format={formatExp}
            />
            <p className="text-xs text-muted">Changing any value restarts both trajectories from the initial condition.</p>
          </ControlGroup>
        </>
      }
    />
  );
}

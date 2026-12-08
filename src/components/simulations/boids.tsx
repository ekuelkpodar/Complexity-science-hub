"use client";

import { useEffect, useRef, useState } from "react";
import { createBoids, DEFAULT_BOIDS_PARAMS, polarisation, resizePopulation, resizeWorld, stepBoids, type BoidsParams, type BoidsState } from "@/lib/simulations/boids";
import { mulberry32, type Rng } from "@/lib/simulations/rng";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, useAnimationLoop, useCanvasSize, useRunState } from "./use-simulation";

const DEFAULT_POPULATION = 150;

export default function Boids() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<BoidsState | null>(null);
  const rngRef = useRef<Rng | null>(null);
  const [params, setParams] = useState<BoidsParams>(DEFAULT_BOIDS_PARAMS);
  const [count, setCount] = useState(DEFAULT_POPULATION);
  const [running, setRunning] = useRunState(true);
  const [readout, setReadout] = useState({ steps: 0, order: 0 });
  const steps = useRef(0);

  const rng = () => (rngRef.current ??= mulberry32(1986));

  /** The flock, created on first use once the canvas has a size. */
  const getSim = (): BoidsState | null => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.clientWidth === 0) return simRef.current;
    return (simRef.current ??= createBoids(count, canvas.clientWidth, canvas.clientHeight, rng(), params));
  };

  const draw = () => {
    const sim = getSim();
    const ctx = context2d(canvasRef.current);
    if (!ctx || !sim) return;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, sim.width, sim.height);
    // Interaction radius of the first boid, for scale.
    if (sim.count > 0) {
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sim.x[0]!, sim.y[0]!, params.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < sim.count; i++) {
      const angle = Math.atan2(sim.vy[i]!, sim.vx[i]!);
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const x = sim.x[i]!;
      const y = sim.y[i]!;
      ctx.fillStyle = i === 0 ? COLORS.warn : COLORS.accent;
      ctx.beginPath();
      ctx.moveTo(x + c * 7, y + s * 7);
      ctx.lineTo(x - c * 4 - s * 3.2, y - s * 4 + c * 3.2);
      ctx.lineTo(x - c * 4 + s * 3.2, y - s * 4 - c * 3.2);
      ctx.closePath();
      ctx.fill();
    }
  };

  useCanvasSize(canvasRef, ({ width, height }) => {
    const sim = getSim();
    if (sim) resizeWorld(sim, width, height);
    draw();
  });
  useEffect(draw);

  const advance = (dtSeconds: number) => {
    const sim = getSim();
    if (!sim) return;
    stepBoids(sim, params, dtSeconds);
    steps.current++;
    draw();
    if (steps.current % 6 === 0 || !running) setReadout({ steps: steps.current, order: polarisation(sim) });
  };

  useAnimationLoop((dt) => advance(dt / 1000), running);

  const reset = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    simRef.current = createBoids(count, canvas.clientWidth, canvas.clientHeight, rng(), params);
    steps.current = 0;
    setReadout({ steps: 0, order: polarisation(simRef.current) });
    draw();
  };

  const changePopulation = (next: number) => {
    setCount(next);
    const sim = getSim();
    if (sim) simRef.current = resizePopulation(sim, next, rng(), params);
  };
  const patch = (p: Partial<BoidsParams>) => setParams({ ...params, ...p });

  return (
    <SimulationFrame
      slug="boids"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`${count} boids moving in a wrap-around rectangle. Alignment order ${readout.order.toFixed(2)} on a scale from 0 (disordered) to 1 (one shared heading).`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] sm:aspect-[16/10]`}
          />
          <StatRow>
            <Stat label="Time step" value={<span>Step {readout.steps}</span>} testId="sim-counter" />
            <Stat label="Population" value={count} color={COLORS.accent} />
            <Stat label="Alignment order" value={readout.order.toFixed(2)} />
            <Stat label="Radius shown" value={`${params.radius} px`} color={COLORS.warn} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused at step ${readout.steps}; alignment order ${readout.order.toFixed(2)}`} />
          <p className="text-xs text-muted">
            The circle marks the interaction radius of one highlighted boid. Alignment order is the length of the average heading vector: near 0 for
            disordered motion, near 1 when the whole population moves in one direction.
          </p>
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={() => advance(1 / 60)} onReset={reset} />
          </ControlGroup>
          <ControlGroup title="Population">
            <Slider label="Population" value={count} min={10} max={400} step={10} onChange={changePopulation} />
            <Slider label="Interaction radius" value={params.radius} min={15} max={120} step={5} onChange={(radius) => patch({ radius })} format={(v) => `${v} px`} />
          </ControlGroup>
          <ControlGroup title="Steering rules">
            <Slider label="Separation weight" value={params.separation} min={0} max={3} step={0.1} onChange={(separation) => patch({ separation })} format={(v) => v.toFixed(1)} />
            <Slider label="Alignment weight" value={params.alignment} min={0} max={3} step={0.1} onChange={(alignment) => patch({ alignment })} format={(v) => v.toFixed(1)} />
            <Slider label="Cohesion weight" value={params.cohesion} min={0} max={3} step={0.1} onChange={(cohesion) => patch({ cohesion })} format={(v) => v.toFixed(1)} />
            <p className="text-xs text-muted">Set a weight to 0 to switch that rule off. Separation acts within 40% of the interaction radius.</p>
          </ControlGroup>
        </>
      }
    />
  );
}

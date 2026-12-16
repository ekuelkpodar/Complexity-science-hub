"use client";

import { useEffect, useRef, useState } from "react";
import { Select } from "@/components/ui/input";
import {
  createGrayScott, DEFAULT_DIFFUSION, GRAY_SCOTT_PRESETS, meanOf, seedSquare, stepGrayScott, type GrayScottPreset, type GrayScottState,
} from "@/lib/simulations/gray-scott";
import { mulberry32 } from "@/lib/simulations/rng";
import { pushLimited, SeriesChart } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, mix, paintGrid, rgb, useAnimationLoop, useCanvasSize, useMutableSim, useRunState } from "./use-simulation";

const COLS = 160;
const ROWS = 100;
const HISTORY_LIMIT = 300;
const LOW = rgb(COLORS.bg);
const MID = rgb(COLORS.accent2);
const HIGH = rgb(COLORS.ink);

interface Sim {
  field: GrayScottState;
  step: number;
  history: { step: number; meanV: number }[];
}

function makeSim(seed: number): Sim {
  const field = createGrayScott(COLS, ROWS);
  const rng = mulberry32(seed);
  seedSquare(field, COLS / 2, ROWS / 2, 5);
  for (let k = 0; k < 6; k++) seedSquare(field, Math.floor(rng() * COLS), Math.floor(rng() * ROWS), 2 + Math.floor(rng() * 3));
  return { field, step: 0, history: [{ step: 0, meanV: meanOf(field.v) }] };
}

/** Precomputed colour ramp for V in [0, 0.5]. */
const RAMP = Array.from({ length: 256 }, (_, i) => {
  const t = i / 255;
  return t < 0.5 ? mix(LOW, MID, t * 2) : mix(MID, HIGH, (t - 0.5) * 2);
});

export default function ReactionDiffusion() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scratch = useRef<HTMLCanvasElement | null>(null);
  const painting = useRef(false);
  const [preset, setPreset] = useState<GrayScottPreset | "custom">("spots");
  const [feed, setFeed] = useState<number>(GRAY_SCOTT_PRESETS.spots.feed);
  const [kill, setKill] = useState<number>(GRAY_SCOTT_PRESETS.spots.kill);
  const [stepsPerFrame, setStepsPerFrame] = useState(10);
  const { get, view, publish, replace } = useMutableSim(() => makeSim(1952), (s) => ({ step: s.step, history: s.history }));
  const [running, setRunning] = useRunState(true);
  const size = useCanvasSize(canvasRef);

  const advance = (steps: number) => {
    const sim = get();
    stepGrayScott(sim.field, { feed, kill, ...DEFAULT_DIFFUSION }, steps);
    const before = sim.step;
    sim.step += steps;
    if (Math.floor(sim.step / 50) > Math.floor(before / 50)) sim.history = pushLimited(sim.history, { step: sim.step, meanV: meanOf(sim.field.v) }, HISTORY_LIMIT);
    publish();
  };
  useAnimationLoop(() => advance(stepsPerFrame), running);

  useEffect(() => {
    const sim = get();
    const ctx = context2d(canvasRef.current);
    if (!ctx || size.width === 0) return;
    paintGrid(ctx, size, COLS, ROWS, scratch, (data) => {
      const v = sim.field.v;
      for (let i = 0; i < v.length; i++) {
        const c = RAMP[Math.min(255, Math.floor(v[i]! * 2 * 255))]!;
        data[i * 4] = c[0];
        data[i * 4 + 1] = c[1];
        data[i * 4 + 2] = c[2];
      }
    });
  });

  const seedAt = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * COLS);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * ROWS);
    seedSquare(get().field, x, y, 2);
    publish();
  };

  const choosePreset = (p: GrayScottPreset | "custom") => {
    setPreset(p);
    if (p === "custom") return;
    setFeed(GRAY_SCOTT_PRESETS[p].feed);
    setKill(GRAY_SCOTT_PRESETS[p].kill);
  };
  const meanV = view.history[view.history.length - 1]?.meanV ?? 0;

  return (
    <SimulationFrame
      slug="reaction-diffusion"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Concentration of chemical V on a ${COLS} by ${ROWS} grid after ${view.step} steps, with feed rate ${feed.toFixed(4)} and kill rate ${kill.toFixed(4)}. Light regions have high V. Click or drag to add V.`}
            className={`${canvasClass} aspect-[8/5] cursor-crosshair`}
            onPointerDown={(e) => {
              painting.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              seedAt(e);
            }}
            onPointerMove={(e) => painting.current && seedAt(e)}
            onPointerUp={() => (painting.current = false)}
            onPointerCancel={() => (painting.current = false)}
          />
          <StatRow>
            <Stat label="Time step" value={<span>Step {view.step}</span>} testId="sim-counter" />
            <Stat label="Feed F" value={feed.toFixed(4)} />
            <Stat label="Kill k" value={kill.toFixed(4)} />
            <Stat label="Mean V" value={meanV.toFixed(4)} color={COLORS.accent2} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused at step ${view.step}`} />
          <p className="text-xs text-muted">Dark: little V (mostly U). Blue to white: increasing V. Click or drag on the field to add patches of V.</p>
          <SeriesChart
            title="Mean concentration of V"
            label="Line chart of the mean concentration of V over time."
            data={view.history}
            xKey="step"
            series={[{ key: "meanV", name: "Mean V", color: COLORS.accent2 }]}
            yDomain={[0, "auto"]}
            yFormat={(v) => v.toFixed(3)}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons running={running} onToggle={() => setRunning(!running)} onStep={() => advance(stepsPerFrame)} onReset={() => replace(makeSim(1952))} />
            <Slider label="Steps per frame" value={stepsPerFrame} min={1} max={30} onChange={setStepsPerFrame} />
          </ControlGroup>
          <ControlGroup title="Reaction">
            <Select label="Preset" value={preset} onChange={(e) => choosePreset(e.target.value as GrayScottPreset | "custom")}>
              {Object.entries(GRAY_SCOTT_PRESETS).map(([key, p]) => (
                <option key={key} value={key}>
                  {p.label} (F {p.feed}, k {p.kill})
                </option>
              ))}
              <option value="custom">Custom</option>
            </Select>
            <Slider label="Feed rate F" value={feed} min={0.01} max={0.1} step={0.0005} onChange={(v) => { setFeed(v); setPreset("custom"); }} format={(v) => v.toFixed(4)} />
            <Slider label="Kill rate k" value={kill} min={0.04} max={0.07} step={0.0005} onChange={(v) => { setKill(v); setPreset("custom"); }} format={(v) => v.toFixed(4)} />
            <p className="text-xs text-muted">
              Diffusion rates are fixed at D<sub>u</sub> = {DEFAULT_DIFFUSION.du} and D<sub>v</sub> = {DEFAULT_DIFFUSION.dv}. Small changes in F and k switch between
              qualitatively different patterns; many combinations simply decay to the uniform state.
            </p>
          </ControlGroup>
        </>
      }
    />
  );
}

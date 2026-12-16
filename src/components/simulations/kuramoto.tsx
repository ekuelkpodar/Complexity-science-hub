"use client";

import { useEffect, useRef, useState } from "react";
import { Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createKuramoto, criticalCoupling, orderParameter, stepKuramoto, type KuramotoState } from "@/lib/simulations/kuramoto";
import { mulberry32 } from "@/lib/simulations/rng";
import { pushLimited, SeriesChart } from "./charts";
import { canvasClass, ControlGroup, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, mix, randomSeed, rgb, useAnimationLoop, useCanvasSize, useMutableSim, useRunState } from "./use-simulation";

const DT = 0.05;
const STEPS_PER_FRAME = 2;
const SAMPLE_EVERY = 5;
const HISTORY_LIMIT = 400;

interface Sim {
  osc: KuramotoState;
  step: number;
  history: { t: number; r: number }[];
}

function makeSim(n: number, spread: number, seed: number): Sim {
  const osc = createKuramoto(n, spread, mulberry32(seed));
  return { osc, step: 0, history: [{ t: 0, r: orderParameter(osc.theta).r }] };
}

const LOW = rgb(COLORS.accent2);
const HIGH = rgb(COLORS.warn);

export default function Kuramoto() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [n, setN] = useState(120);
  const [spread, setSpread] = useState(1);
  const [coupling, setCoupling] = useState(2.5);
  const [seed, setSeed] = useState(1975);
  const { get, view, publish, replace } = useMutableSim(() => makeSim(120, 1, 1975), (s) => ({ step: s.step, history: s.history, ...orderParameter(s.osc.theta) }));
  const [running, setRunning] = useRunState(true);
  const size = useCanvasSize(canvasRef);

  const advance = (steps: number) => {
    const sim = get();
    for (let i = 0; i < steps; i++) {
      stepKuramoto(sim.osc, coupling, DT);
      sim.step++;
      if (sim.step % SAMPLE_EVERY === 0) sim.history = pushLimited(sim.history, { t: Number(sim.osc.time.toFixed(2)), r: orderParameter(sim.osc.theta).r }, HISTORY_LIMIT);
    }
    publish();
  };
  useAnimationLoop(() => advance(STEPS_PER_FRAME), running);

  const { r, step, history } = view;
  const kc = criticalCoupling(spread);

  useEffect(() => {
    const sim = get();
    const { r, psi } = orderParameter(sim.osc.theta);
    const ctx = context2d(canvasRef.current);
    const { width: w, height: h } = size;
    if (!ctx || w === 0) return;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    const wide = w > 1.4 * h;
    const circleW = wide ? w / 2 : w;
    const circleH = wide ? h : h / 2;
    const cx = circleW / 2;
    const cy = circleH / 2;
    const R = Math.min(circleW, circleH) / 2 - 18;
    const maxOmega = Math.max(3 * spread, 1e-6);
    const colorOf = (omega: number) => {
      const c = mix(LOW, HIGH, (omega + maxOmega) / (2 * maxOmega));
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    };
    // Unit circle with oscillators.
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
    const { theta, omega } = sim.osc;
    for (let i = 0; i < theta.length; i++) {
      ctx.fillStyle = colorOf(omega[i]!);
      ctx.beginPath();
      ctx.arc(cx + R * Math.cos(theta[i]!), cy - R * Math.sin(theta[i]!), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Order parameter arrow r e^{iψ}.
    ctx.strokeStyle = COLORS.accent;
    ctx.fillStyle = COLORS.accent;
    ctx.lineWidth = 2.5;
    const ax = cx + R * r * Math.cos(psi);
    const ay = cy - R * r * Math.sin(psi);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ax, ay, 4, 0, Math.PI * 2);
    ctx.fill();
    // Phase relative to ψ against natural frequency.
    const ox = wide ? circleW : 0;
    const oy = wide ? 0 : circleH;
    const pw = (wide ? w / 2 : w) - 40;
    const ph = (wide ? h : h / 2) - 40;
    const left = ox + 30;
    const top = oy + 16;
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(left, top, pw, ph);
    ctx.beginPath();
    ctx.moveTo(left, top + ph / 2);
    ctx.lineTo(left + pw, top + ph / 2);
    ctx.moveTo(left + pw / 2, top);
    ctx.lineTo(left + pw / 2, top + ph);
    ctx.stroke();
    ctx.fillStyle = COLORS.muted;
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillText("θ − ψ", left - 28, top + 10);
    ctx.fillText("+π", left - 22, top + 22);
    ctx.fillText("−π", left - 22, top + ph);
    ctx.fillText("natural frequency ω →", left + 4, top + ph + 14);
    for (let i = 0; i < theta.length; i++) {
      let d = theta[i]! - psi;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const x = left + pw / 2 + (omega[i]! / maxOmega) * (pw / 2);
      if (x < left || x > left + pw) continue;
      ctx.fillStyle = colorOf(omega[i]!);
      ctx.beginPath();
      ctx.arc(x, top + ph / 2 - (d / Math.PI) * (ph / 2), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const regenerate = (nextN: number, nextSpread: number, nextSeed = seed) => {
    replace(makeSim(nextN, nextSpread, nextSeed));
  };

  return (
    <SimulationFrame
      slug="kuramoto-synchronization"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`${n} phase oscillators on a circle, coupling K = ${coupling.toFixed(2)}. Order parameter r = ${r.toFixed(2)} (0 incoherent, 1 fully synchronised). A second panel plots each oscillator's phase relative to the mean phase against its natural frequency.`}
            className={`${canvasClass} aspect-[4/3] max-h-[70vh] sm:aspect-[2/1]`}
          />
          <StatRow>
            <Stat label="Time step" value={<span>Step {step}</span>} testId="sim-counter" />
            <Stat label="Order r" value={r.toFixed(3)} color={COLORS.accent} testId="sim-order" />
            <Stat label="Coupling K" value={coupling.toFixed(2)} />
            <Stat label="K_c (theory)" value={kc.toFixed(2)} color={COLORS.warn} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused at step ${step}; order parameter ${r.toFixed(2)}`} />
          <p className="text-xs text-muted">
            Dot colour runs from blue (slowest natural frequency) to amber (fastest). The green arrow is the order parameter r e<sup>iψ</sup>. On the
            right, oscillators locked to the group lie on a curve through the centre; drifting ones are scattered vertically.
          </p>
          <SeriesChart
            title="Order parameter over time"
            label={`Line chart of the order parameter r over time; currently ${r.toFixed(2)}.`}
            data={history}
            xKey="t"
            xLabel="t ="
            series={[{ key: "r", name: "r", color: COLORS.accent }]}
            yDomain={[0, 1]}
          />
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons
              running={running}
              onToggle={() => setRunning(!running)}
              onStep={() => advance(1)}
              onReset={() => regenerate(n, spread)}
            />
            <p className="text-xs text-muted">Reset returns to the same random phases and frequencies. Changing K takes effect immediately.</p>
          </ControlGroup>
          <ControlGroup title="Coupling">
            <Slider label="Coupling strength K" value={coupling} min={0} max={6} step={0.05} onChange={setCoupling} format={(v) => v.toFixed(2)} hint={`Theory for an infinite population predicts r > 0 above K_c ≈ ${kc.toFixed(2)}.`} />
          </ControlGroup>
          <ControlGroup title="Population">
            <Slider label="Oscillators N" value={n} min={10} max={500} step={10} onChange={(v) => { setN(v); regenerate(v, spread); }} />
            <Slider label="Frequency spread σ" value={spread} min={0.1} max={2} step={0.05} onChange={(v) => { setSpread(v); regenerate(n, v); }} format={(v) => v.toFixed(2)} hint="Standard deviation of the Gaussian natural frequencies." />
            <Button size="sm" data-testid="sim-random" onClick={() => { const s = randomSeed(); setSeed(s); regenerate(n, spread, s); }}>
              <Shuffle aria-hidden /> New random draw
            </Button>
          </ControlGroup>
        </>
      }
    />
  );
}

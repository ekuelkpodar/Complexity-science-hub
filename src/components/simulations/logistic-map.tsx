"use client";

import { useEffect, useRef, useState } from "react";
import { Select } from "@/components/ui/input";
import { BIFURCATION_PLOTTED, BIFURCATION_TRANSIENT, bifurcationData, classifyLongRun, orbit } from "@/lib/simulations/logistic";
import { canvasClass, ControlGroup, Panel, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, useAnimationLoop, useCanvasSize, useRunState } from "./use-simulation";

const WINDOW = 100;
const START_ITERATIONS = 40;
const MAX_ITERATIONS = 5000;
const ITERATIONS_PER_SECOND = 12;
const RANGES = { full: [0, 4], zoom: [2.8, 4] } as const;
type RangeKey = keyof typeof RANGES;

function describe(r: number): string {
  const b = classifyLongRun(r);
  if (b.kind === "fixed-point") return `Fixed point at x ≈ ${b.value.toFixed(4)}`;
  if (b.kind === "periodic") return `Periodic, period ${b.period}`;
  return "Chaotic or period above 64";
}

export default function LogisticMap() {
  const seriesRef = useRef<HTMLCanvasElement>(null);
  const diagramRef = useRef<HTMLCanvasElement>(null);
  const cache = useRef<{ key: string; image: HTMLCanvasElement } | null>(null);
  const [r, setR] = useState(3.7);
  const [x0, setX0] = useState(0.2);
  const [exponent, setExponent] = useState(-4);
  const [second, setSecond] = useState(true);
  const [range, setRange] = useState<RangeKey>("zoom");
  const [n, setN] = useState(START_ITERATIONS);
  const [running, setRunning] = useRunState(false);
  const seriesSize = useCanvasSize(seriesRef);
  const diagramSize = useCanvasSize(diagramRef);
  const accumulator = useRef(0);

  useAnimationLoop((dt) => {
    accumulator.current += dt;
    const interval = 1000 / ITERATIONS_PER_SECOND;
    if (accumulator.current < interval) return;
    accumulator.current %= interval;
    if (n >= MAX_ITERATIONS) setRunning(false);
    else setN(n + 1);
  }, running);

  const a = orbit(r, x0, n);
  const b = orbit(r, Math.min(0.999999, x0 + 10 ** exponent), n);
  const current = a[n] ?? x0;
  const gap = Math.abs(current - (b[n] ?? x0));

  // Time series: the last WINDOW iterations of one or two orbits.
  useEffect(() => {
    const ctx = context2d(seriesRef.current);
    const { width: w, height: h } = seriesSize;
    if (!ctx || w === 0) return;
    const left = 30;
    const bottom = 18;
    const top = 8;
    const first = Math.max(0, n - WINDOW);
    const X = (i: number) => left + ((i - first) / WINDOW) * (w - left - 8);
    const Y = (v: number) => top + (1 - v) * (h - top - bottom);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.font = "10px ui-monospace, monospace";
    ctx.lineWidth = 1;
    for (const v of [0, 0.5, 1]) {
      ctx.strokeStyle = COLORS.line;
      ctx.beginPath();
      ctx.moveTo(left, Y(v) + 0.5);
      ctx.lineTo(w - 8, Y(v) + 0.5);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(v.toFixed(1), 6, Y(v) + 3);
    }
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(`n = ${first}`, left, h - 4);
    const label = `n = ${first + WINDOW}`;
    ctx.fillText(label, w - 8 - ctx.measureText(label).width, h - 4);
    const series: [Float64Array, string][] = second ? [[b, COLORS.warn], [a, COLORS.accent]] : [[a, COLORS.accent]];
    for (const [values, color] of series) {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = first; i <= n; i++) {
        if (i === first) ctx.moveTo(X(i), Y(values[i]!));
        else ctx.lineTo(X(i), Y(values[i]!));
      }
      ctx.stroke();
      for (let i = first; i <= n; i++) {
        ctx.beginPath();
        ctx.arc(X(i), Y(values[i]!), 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  // Bifurcation diagram: computed once per size and range, then redrawn with the marker.
  useEffect(() => {
    const ctx = context2d(diagramRef.current);
    const { width: w, height: h } = diagramSize;
    if (!ctx || w === 0) return;
    const [rMin, rMax] = RANGES[range];
    const left = 30;
    const bottom = 18;
    const top = 6;
    const plotW = Math.max(1, Math.floor(w - left - 8));
    const plotH = Math.max(1, Math.floor(h - top - bottom));
    const key = `${plotW}x${plotH}:${range}`;
    if (cache.current?.key !== key) {
      const data = bifurcationData(rMin, rMax, plotW);
      const image = document.createElement("canvas");
      image.width = plotW;
      image.height = plotH;
      const ictx = image.getContext("2d");
      if (ictx) {
        const counts = new Uint16Array(plotW * plotH);
        for (let c = 0; c < plotW; c++) {
          for (let k = 0; k < data.perColumn; k++) {
            const y = Math.min(plotH - 1, Math.max(0, Math.round((1 - data.values[c * data.perColumn + k]!) * (plotH - 1))));
            counts[y * plotW + c] = counts[y * plotW + c]! + 1;
          }
        }
        const pixels = ictx.createImageData(plotW, plotH);
        for (let i = 0; i < counts.length; i++) {
          if (!counts[i]) continue;
          pixels.data[i * 4] = 0xb8;
          pixels.data[i * 4 + 1] = 0xe3;
          pixels.data[i * 4 + 2] = 0x9b;
          pixels.data[i * 4 + 3] = Math.min(255, 70 + counts[i]! * 45);
        }
        ictx.putImageData(pixels, 0, 0);
      }
      cache.current = { key, image };
    }
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(cache.current.image, left, top);
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillStyle = COLORS.muted;
    ctx.fillText("1.0", 6, top + 8);
    ctx.fillText("0.0", 6, top + plotH);
    const ticks = range === "full" ? [0, 1, 2, 3, 4] : [2.8, 3, 3.2, 3.4, 3.6, 3.8, 4];
    for (const t of ticks) {
      const x = left + ((t - rMin) / (rMax - rMin)) * (plotW - 1);
      const text = `${t}`;
      ctx.fillText(text, Math.min(w - ctx.measureText(text).width - 2, Math.max(left, x - ctx.measureText(text).width / 2)), h - 4);
    }
    if (r >= rMin && r <= rMax) {
      const x = left + ((r - rMin) / (rMax - rMin)) * (plotW - 1);
      ctx.strokeStyle = COLORS.warn;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + plotH);
      ctx.stroke();
    }
  }, [diagramSize, range, r]);

  const behaviour = describe(r);
  const [rMin, rMax] = RANGES[range];

  return (
    <SimulationFrame
      slug="logistic-map"
      stage={
        <>
          <Panel title={`Time series — last ${WINDOW} iterations`}>
            <canvas
              ref={seriesRef}
              data-testid="sim-canvas"
              role="img"
              aria-label={`Orbit of the logistic map for r = ${r.toFixed(3)} after ${n} iterations; current value ${current.toFixed(4)}. Long-run behaviour: ${behaviour}.`}
              className={`${canvasClass} h-56 sm:h-64`}
            />
          </Panel>
          <StatRow>
            <Stat label="Iteration" value={<span>Iteration {n}</span>} testId="sim-counter" />
            <Stat label="xₙ" value={current.toFixed(5)} color={COLORS.accent} />
            <Stat label="|Δxₙ| second orbit" value={second ? gap.toExponential(2) : "off"} color={COLORS.warn} />
            <Stat label="Growth r" value={r.toFixed(3)} />
          </StatRow>
          <p data-testid="sim-behaviour" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink">
            <span className="eyebrow mr-2">Long-run behaviour at r = {r.toFixed(3)}</span>
            {behaviour}
          </p>
          <RunStatus running={running} pausedText={`Paused at iteration ${n}; value ${current.toFixed(4)}. ${behaviour}.`} />
          <Panel title="Bifurcation diagram">
            <canvas
              ref={diagramRef}
              role="img"
              aria-label={`Bifurcation diagram of the logistic map for r from ${rMin} to ${rMax}: long-run values of x against r, with a marker at r = ${r.toFixed(3)}.`}
              className="block h-64 w-full rounded border border-line bg-bg sm:h-80"
            />
            <p className="mt-2 text-xs text-muted">
              Horizontal axis: growth parameter r. Vertical axis: values of x visited after {BIFURCATION_TRANSIENT} discarded iterations (next{" "}
              {BIFURCATION_PLOTTED} plotted). The vertical line marks the current r{r < rMin ? " (currently left of the displayed range)" : ""}.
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
              onStep={() => setN(Math.min(MAX_ITERATIONS, n + 1))}
              onReset={() => {
                setRunning(false);
                setN(START_ITERATIONS);
              }}
            />
            <p className="text-xs text-muted">Start adds one iteration at a time to the time series.</p>
          </ControlGroup>
          <ControlGroup title="Parameters">
            <Slider label="Growth parameter r" value={r} min={0} max={4} step={0.001} onChange={setR} format={(v) => v.toFixed(3)} />
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Example growth rates">
              {[2.5, 3.2, 3.5, 3.83, 3.9].map((v) => (
                <button key={v} type="button" onClick={() => setR(v)} className="rounded border border-line px-2 py-1 font-mono text-xs text-muted hover:text-ink">
                  r = {v}
                </button>
              ))}
            </div>
            <Slider label="Initial value x₀" value={x0} min={0.01} max={0.99} step={0.01} onChange={setX0} format={(v) => v.toFixed(2)} />
          </ControlGroup>
          <ControlGroup title="Sensitivity">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={second} onChange={(e) => setSecond(e.target.checked)} className="size-4 accent-[#B8E39B]" />
              Show a second orbit starting nearby
            </label>
            <Slider label="Second orbit offset" value={exponent} min={-6} max={-2} onChange={setExponent} format={(v) => `1e${v}`} />
            <p className="text-xs text-muted">In a periodic regime the two orbits merge; in a chaotic regime the gap grows until the orbits are unrelated.</p>
          </ControlGroup>
          <ControlGroup title="Diagram">
            <Select label="Displayed range of r" value={range} onChange={(e) => setRange(e.target.value as RangeKey)}>
              <option value="zoom">2.8 – 4 (period doubling and chaos)</option>
              <option value="full">0 – 4 (full range)</option>
            </Select>
          </ControlGroup>
        </>
      }
    />
  );
}

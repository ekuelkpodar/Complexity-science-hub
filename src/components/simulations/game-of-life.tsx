"use client";

import { useEffect, useRef, useState } from "react";
import { Shuffle } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { createGrid, getCell, population, randomize, setCell, step, type Boundary } from "@/lib/simulations/life";
import { mulberry32 } from "@/lib/simulations/rng";
import { canvasClass, ControlGroup, Panel, RunStatus, SimulationFrame, Slider, Stat, StatRow, TransportButtons } from "./controls";
import { COLORS, context2d, useAnimationLoop, useCanvasSize, useRunState } from "./use-simulation";

const COLS = 64;
const ROWS = 40;
const HISTORY_LIMIT = 400;

interface LifeState {
  grid: Uint8Array;
  generation: number;
  history: { generation: number; population: number }[];
}

function fresh(grid: Uint8Array): LifeState {
  return { grid, generation: 0, history: [{ generation: 0, population: population(grid) }] };
}

function advance(state: LifeState, boundary: Boundary): LifeState {
  const grid = step(state.grid, COLS, ROWS, boundary);
  const generation = state.generation + 1;
  return { grid, generation, history: [...state.history, { generation, population: population(grid) }].slice(-HISTORY_LIMIT) };
}

export default function GameOfLife() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<LifeState>(() => fresh(randomize(COLS, ROWS, 0.25, mulberry32(1970))));
  const [running, setRunning] = useRunState(false);
  const [speed, setSpeed] = useState(10);
  const [density, setDensity] = useState(25);
  const [boundary, setBoundary] = useState<Boundary>("wrap");
  const size = useCanvasSize(canvasRef);
  const accumulator = useRef(0);
  const paint = useRef<0 | 1 | null>(null);

  useAnimationLoop((dt) => {
    accumulator.current += dt;
    const interval = 1000 / speed;
    if (accumulator.current >= interval) {
      accumulator.current %= interval;
      setState(advance(state, boundary));
    }
  }, running);

  useEffect(() => {
    const ctx = context2d(canvasRef.current);
    if (!ctx || size.width === 0) return;
    const cw = size.width / COLS;
    const ch = size.height / ROWS;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, size.width, size.height);
    if (cw >= 6) {
      ctx.strokeStyle = COLORS.panel;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < COLS; x++) {
        ctx.moveTo(Math.round(x * cw) + 0.5, 0);
        ctx.lineTo(Math.round(x * cw) + 0.5, size.height);
      }
      for (let y = 1; y < ROWS; y++) {
        ctx.moveTo(0, Math.round(y * ch) + 0.5);
        ctx.lineTo(size.width, Math.round(y * ch) + 0.5);
      }
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.accent;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (state.grid[y * COLS + x]) ctx.fillRect(x * cw + 0.5, y * ch + 0.5, Math.max(cw - 1, 1), Math.max(ch - 1, 1));
      }
    }
  }, [state.grid, size]);

  const cellAt = (event: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(COLS - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * COLS)));
    const y = Math.min(ROWS - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * ROWS)));
    return [x, y];
  };
  const paintCell = (x: number, y: number, value: 0 | 1) => {
    if (getCell(state.grid, COLS, x, y) === value) return;
    const grid = setCell(state.grid, COLS, x, y, value);
    const history = state.history.slice(0, -1).concat({ generation: state.generation, population: population(grid) });
    setState({ ...state, grid, history });
  };

  const current = state.history[state.history.length - 1]?.population ?? 0;
  const peak = Math.max(...state.history.map((h) => h.population));
  const percent = ((current / (COLS * ROWS)) * 100).toFixed(1);

  return (
    <SimulationFrame
      slug="game-of-life"
      stage={
        <>
          <canvas
            ref={canvasRef}
            data-testid="sim-canvas"
            role="img"
            aria-label={`Game of Life grid, ${COLS} by ${ROWS} cells, ${current} alive at generation ${state.generation}. Click or drag to edit cells.`}
            className={`${canvasClass} aspect-[8/5] cursor-crosshair`}
            onPointerDown={(e) => {
              const [x, y] = cellAt(e);
              const value = getCell(state.grid, COLS, x, y) ? 0 : 1;
              paint.current = value;
              e.currentTarget.setPointerCapture(e.pointerId);
              paintCell(x, y, value);
            }}
            onPointerMove={(e) => {
              if (paint.current === null) return;
              const [x, y] = cellAt(e);
              paintCell(x, y, paint.current);
            }}
            onPointerUp={() => (paint.current = null)}
            onPointerCancel={() => (paint.current = null)}
          />
          <StatRow>
            <Stat label="Generation" value={<span>Generation {state.generation}</span>} testId="sim-counter" />
            <Stat label="Population" value={current} color={COLORS.accent} />
            <Stat label="Alive" value={`${percent}%`} />
            <Stat label="Peak (window)" value={peak} />
          </StatRow>
          <RunStatus running={running} pausedText={`Paused at generation ${state.generation} with ${current} live cells`} />
          <Panel title="Population over time">
            <div className="h-40" role="img" aria-label={`Line chart of live cells per generation; currently ${current}.`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={state.history} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke={COLORS.line} strokeDasharray="2 4" />
                  <XAxis dataKey="generation" type="number" domain={["dataMin", "dataMax"]} stroke={COLORS.muted} tick={{ fontSize: 10 }} />
                  <YAxis stroke={COLORS.muted} tick={{ fontSize: 10 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: COLORS.panel, border: `1px solid ${COLORS.line}`, fontSize: 12 }} labelFormatter={(g) => `Generation ${g}`} />
                  <Line type="monotone" dataKey="population" name="Live cells" stroke={COLORS.accent} dot={false} strokeWidth={1.5} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </>
      }
      controls={
        <>
          <ControlGroup title="Run">
            <TransportButtons
              running={running}
              onToggle={() => setRunning(!running)}
              onStep={() => setState(advance(state, boundary))}
              onReset={() => {
                setRunning(false);
                setState(fresh(createGrid(COLS, ROWS)));
              }}
              resetLabel="Clear"
            />
            <Slider label="Speed" value={speed} min={1} max={30} onChange={setSpeed} format={(v) => `${v} gen/s`} />
          </ControlGroup>
          <ControlGroup title="Initial condition">
            <Slider label="Initial density" value={density} min={5} max={60} onChange={setDensity} format={(v) => `${v}%`} />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                data-testid="sim-random"
                onClick={() => setState(fresh(randomize(COLS, ROWS, density / 100, mulberry32((Math.random() * 2 ** 31) | 0))))}
              >
                <Shuffle aria-hidden /> Randomise
              </Button>
            </div>
            <p className="text-xs text-muted">Click or drag on the grid to switch cells on or off, while paused or running.</p>
          </ControlGroup>
          <ControlGroup title="Boundary">
            <Select label="Boundary condition" value={boundary} onChange={(e) => setBoundary(e.target.value as Boundary)}>
              <option value="wrap">Toroidal (edges wrap around)</option>
              <option value="fixed">Fixed (outside is always dead)</option>
            </Select>
            <p className="text-xs text-muted">
              {boundary === "wrap"
                ? `The ${COLS} × ${ROWS} grid is a torus: the left edge neighbours the right edge and the top neighbours the bottom.`
                : `The ${COLS} × ${ROWS} grid has a fixed border: every cell beyond the edge is treated as permanently dead.`}
            </p>
          </ControlGroup>
        </>
      }
    />
  );
}

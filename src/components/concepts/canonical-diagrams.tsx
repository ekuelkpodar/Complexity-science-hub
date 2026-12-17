import type { ReactNode } from "react";
import type { DIAGRAM_KEYS } from "@/lib/data/schemas";

export type DiagramKey = (typeof DIAGRAM_KEYS)[number];

const INK = "var(--color-ink)";
const MUTED = "var(--color-muted)";
const LINE = "var(--color-line)";
const A1 = "var(--color-accent)";
const A2 = "var(--color-accent-2)";
const WARN = "var(--color-warn)";

const W = 560;
const H = 300;

function Arrow({ id = "arrow", color = MUTED }: { id?: string; color?: string }) {
  return (
    <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill={color} />
    </marker>
  );
}

function Label({ x, y, children, anchor = "middle", size = 13, color = INK }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end"; size?: number; color?: string }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fill={color}>
      {children}
    </text>
  );
}

function Box({ x, y, w, h, label, color = A2 }: { x: number; y: number; w: number; h: number; label: string; color?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} fill="var(--color-bg)" stroke={color} strokeWidth={1.5} />
      <Label x={x + w / 2} y={y + h / 2 + 4}>
        {label}
      </Label>
    </g>
  );
}

function Axes({ x = 60, y = 260, w = 460, h = 220, xLabel, yLabel }: { x?: number; y?: number; w?: number; h?: number; xLabel: string; yLabel: string }) {
  return (
    <g>
      <line x1={x} y1={y} x2={x + w} y2={y} stroke={MUTED} markerEnd="url(#arrow)" />
      <line x1={x} y1={y} x2={x} y2={y - h} stroke={MUTED} markerEnd="url(#arrow)" />
      <Label x={x + w} y={y + 22} anchor="end" size={12} color={MUTED}>
        {xLabel}
      </Label>
      <text x={x - 14} y={y - h} fontSize={12} fill={MUTED} textAnchor="end" transform={`rotate(-90 ${x - 14} ${y - h})`}>
        {yLabel}
      </text>
    </g>
  );
}

/* ---------- computed figures ---------- */

function rule30(rows: number, cols: number): number[][] {
  let cells: number[] = Array.from({ length: cols }, (_, i) => (i === Math.floor(cols / 2) ? 1 : 0));
  const out = [cells];
  for (let r = 1; r < rows; r++) {
    cells = cells.map((_, i) => {
      const l = cells[(i - 1 + cols) % cols] ?? 0;
      const c = cells[i] ?? 0;
      const rr = cells[(i + 1) % cols] ?? 0;
      return (30 >> ((l << 2) | (c << 1) | rr)) & 1;
    });
    out.push(cells);
  }
  return out;
}

function logisticPath(): string {
  const seen = new Set<string>();
  for (let i = 0; i <= 300; i++) {
    const r = 2.8 + (1.2 * i) / 300;
    let x = 0.5;
    for (let k = 0; k < 300; k++) x = r * x * (1 - x);
    for (let k = 0; k < 80; k++) {
      x = r * x * (1 - x);
      seen.add(`${Math.round(60 + ((r - 2.8) / 1.2) * 450)},${Math.round(258 - x * 215)}`);
    }
  }
  return [...seen].map((p) => `M${p}h1`).join("");
}

function lorenzPath(): string {
  let x = 1;
  let y = 1;
  let z = 1;
  const dt = 0.01;
  const parts: string[] = [];
  for (let i = 0; i < 3200; i++) {
    const dx = 10 * (y - x);
    const dy = x * (28 - z) - y;
    const dz = x * y - (8 / 3) * z;
    x += dx * dt;
    y += dy * dt;
    z += dz * dt;
    if (i > 100) parts.push(`${(W / 2 + x * 9).toFixed(1)},${(H - 16 - z * 5).toFixed(1)}`);
  }
  return `M${parts.join(" L")}`;
}

function sierpinski(x: number, y: number, size: number, depth: number): string[] {
  if (depth === 0) {
    const h = (size * Math.sqrt(3)) / 2;
    return [`M${x},${y} l${size},0 l${-size / 2},${-h} z`];
  }
  const s = size / 2;
  const h = (s * Math.sqrt(3)) / 2;
  return [...sierpinski(x, y, s, depth - 1), ...sierpinski(x + s, y, s, depth - 1), ...sierpinski(x + s / 2, y - h, s, depth - 1)];
}

/* ---------- the diagrams ---------- */

type Diagram = { title: string; caption: string; draw: () => ReactNode };

const DIAGRAMS: Record<DiagramKey, Diagram> = {
  "feedback-loop": {
    title: "Feedback loops",
    caption: "A system's output is fed back as input. Reinforcing (positive) feedback amplifies change; balancing (negative) feedback counteracts it.",
    draw: () => (
      <>
        <Box x={40} y={120} w={130} h={50} label="Input" />
        <Box x={215} y={120} w={130} h={50} label="Process" color={A1} />
        <Box x={390} y={120} w={130} h={50} label="Output" />
        <line x1={170} y1={145} x2={213} y2={145} stroke={MUTED} markerEnd="url(#arrow)" />
        <line x1={345} y1={145} x2={388} y2={145} stroke={MUTED} markerEnd="url(#arrow)" />
        <path d="M455,170 C455,260 105,260 105,172" fill="none" stroke={WARN} strokeWidth={1.5} markerEnd="url(#arrow-warn)" />
        <Label x={280} y={256} color={WARN}>
          feedback: + reinforces · − balances
        </Label>
      </>
    ),
  },
  emergence: {
    title: "Emergence",
    caption: "Simple local interactions among many components give rise to a collective, system-level pattern that no single component exhibits or controls.",
    draw: () => {
      const dots: [number, number][] = Array.from({ length: 24 }, (_, i): [number, number] => [70 + (i % 6) * 34 + ((i * 7) % 11), 120 + Math.floor(i / 6) * 34 + ((i * 5) % 9)]);
      return (
        <>
          {dots.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={5} fill={A2} />
          ))}
          {dots.slice(0, 18).map(([x, y], i) => (
            <line key={`l${i}`} x1={x} y1={y} x2={dots[i + 1]![0]} y2={dots[i + 1]![1]} stroke={LINE} />
          ))}
          <Label x={160} y={270} color={MUTED}>
            micro level: local interactions
          </Label>
          <line x1={290} y1={170} x2={350} y2={170} stroke={MUTED} markerEnd="url(#arrow)" />
          <path d="M370,200 C400,90 480,90 510,200" fill="none" stroke={A1} strokeWidth={3} />
          <path d="M380,210 C410,130 470,130 500,210" fill="none" stroke={A1} strokeWidth={2} strokeOpacity={0.6} />
          <Label x={440} y={270} color={MUTED}>
            macro level: collective pattern
          </Label>
        </>
      );
    },
  },
  hierarchy: {
    title: "Nested hierarchy",
    caption: "Complex systems are often organised as levels of subsystems nested within larger systems, with stronger interactions inside a subsystem than between subsystems.",
    draw: () => (
      <>
        <rect x={40} y={30} width={480} height={240} rx={14} fill="none" stroke={A1} strokeWidth={1.5} />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x={60 + i * 155} y={70} width={135} height={170} rx={10} fill="none" stroke={A2} strokeWidth={1.3} />
            {[0, 1].map((j) => (
              <g key={j}>
                <rect x={74 + i * 155} y={100 + j * 68} width={107} height={52} rx={8} fill="none" stroke={WARN} />
                {[0, 1, 2].map((k) => (
                  <circle key={k} cx={96 + i * 155 + k * 32} cy={126 + j * 68} r={6} fill={WARN} />
                ))}
              </g>
            ))}
          </g>
        ))}
        <Label x={280} y={56} color={MUTED}>
          system ⊃ subsystems ⊃ components
        </Label>
      </>
    ),
  },
  "phase-transition": {
    title: "Phase transition",
    caption: "An order parameter changes abruptly as a control parameter crosses a critical value: the system switches between qualitatively different collective states.",
    draw: () => (
      <>
        <Axes xLabel="control parameter (e.g. temperature)" yLabel="order parameter" />
        <path d="M60,60 C200,62 270,80 300,140 C310,170 312,230 316,260 L520,260" fill="none" stroke={A1} strokeWidth={2.5} />
        <line x1={316} y1={40} x2={316} y2={262} stroke={WARN} strokeDasharray="5 4" />
        <Label x={316} y={34} color={WARN}>
          critical point
        </Label>
        <Label x={150} y={96} color={MUTED}>
          ordered
        </Label>
        <Label x={430} y={244} color={MUTED}>
          disordered
        </Label>
      </>
    ),
  },
  network: {
    title: "Network",
    caption: "Components are drawn as nodes and their interactions as links. A few highly connected hubs and clustered neighbourhoods are typical of many real networks.",
    draw: () => {
      const nodes: [number, number][] = [
        [280, 150], [180, 90], [380, 90], [170, 210], [390, 210], [280, 50], [100, 150], [460, 150], [280, 250], [110, 60], [450, 60], [120, 250], [450, 250],
      ];
      const edges: [number, number][] = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 8], [1, 6], [1, 9], [1, 5], [2, 7], [2, 10], [2, 5], [3, 11], [3, 6], [4, 12], [4, 7], [3, 8], [4, 8]];
      return (
        <>
          {edges.map(([a, b]) => (
            <line key={`${a}-${b}`} x1={nodes[a]![0]} y1={nodes[a]![1]} x2={nodes[b]![0]} y2={nodes[b]![1]} stroke={LINE} strokeWidth={1.5} />
          ))}
          {nodes.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i === 0 ? 14 : i < 5 ? 9 : 6} fill={i === 0 ? A1 : A2} />
          ))}
          <Label x={280} y={292} color={MUTED}>
            hub · nodes · links
          </Label>
        </>
      );
    },
  },
  "power-law": {
    title: "Power-law distribution",
    caption: "On logarithmic axes a power law P(x) ∝ x^−α is a straight line: small events are very common, very large ones rare but not negligible (a heavy tail).",
    draw: () => (
      <>
        <Axes xLabel="log size x" yLabel="log frequency P(x)" />
        <line x1={70} y1={60} x2={500} y2={250} stroke={A1} strokeWidth={2.5} />
        {Array.from({ length: 12 }, (_, i) => {
          const x = 80 + i * 36;
          const y = 64 + (i * 36 * 190) / 430 + ((i * 13) % 7) - 3;
          return <circle key={i} cx={x} cy={y} r={3.5} fill={A2} />;
        })}
        <Label x={360} y={120} color={MUTED}>
          slope = −α
        </Label>
      </>
    ),
  },
  bifurcation: {
    title: "Bifurcation diagram (logistic map)",
    caption: "Long-run values of the logistic map xₙ₊₁ = r·xₙ(1 − xₙ), computed here for r from 2.8 to 4. A single fixed point splits into period 2, 4, 8 … and then chaos.",
    draw: () => (
      <>
        <Axes xLabel="r (2.8 → 4.0)" yLabel="x" />
        <path d={logisticPath()} stroke={A1} strokeWidth={1} strokeOpacity={0.7} />
      </>
    ),
  },
  "cellular-automaton": {
    title: "Elementary cellular automaton (rule 30)",
    caption: "Each row is one time step; each cell's next state depends only on itself and its two neighbours. Computed here from a single live cell, rule 30 produces an irregular, complex pattern.",
    draw: () => {
      const grid = rule30(36, 71);
      const s = 7.6;
      return (
        <g transform={`translate(${(W - 71 * s) / 2} 12)`}>
          {grid.flatMap((r, y) => r.map((c, x) => (c ? <rect key={`${x}-${y}`} x={x * s} y={y * s} width={s - 0.6} height={s - 0.6} fill={A1} /> : null)))}
        </g>
      );
    },
  },
  "black-box": {
    title: "Black box",
    caption: "A system is studied only through the relation between its inputs and outputs, without knowledge of its internal mechanism.",
    draw: () => (
      <>
        <rect x={200} y={90} width={160} height={120} rx={8} fill="#000" stroke={MUTED} />
        <Label x={280} y={155} color={MUTED}>
          ?
        </Label>
        {[110, 150, 190].map((y) => (
          <line key={`i${y}`} x1={70} y1={y} x2={198} y2={y} stroke={A2} markerEnd="url(#arrow)" />
        ))}
        {[120, 180].map((y) => (
          <line key={`o${y}`} x1={362} y1={y} x2={490} y2={y} stroke={A1} markerEnd="url(#arrow)" />
        ))}
        <Label x={110} y={240} color={MUTED}>
          inputs
        </Label>
        <Label x={450} y={240} color={MUTED}>
          outputs
        </Label>
      </>
    ),
  },
  "order-chaos": {
    title: "Between order and chaos",
    caption: "Many complex behaviours are found between rigid order and random disorder: structured enough to store information, variable enough to change.",
    draw: () => (
      <>
        {Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => <rect key={`o${r}${c}`} x={40 + c * 22} y={80 + r * 22} width={16} height={16} fill={(r + c) % 2 ? A2 : "none"} stroke={A2} />))}
        {rule30(6, 6).map((row, r) => row.map((_, c) => {
          const on = ((r * 7 + c * 3) % 5 === 0) || ((r + c * c) % 4 === 1);
          return <rect key={`m${r}${c}`} x={212 + c * 22} y={80 + r * 22} width={16} height={16} fill={on ? A1 : "none"} stroke={A1} />;
        }))}
        {Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => <rect key={`d${r}${c}`} x={384 + c * 22} y={80 + r * 22} width={16} height={16} fill={(r * 31 + c * 17 + r * c * 7) % 3 === 0 ? WARN : "none"} stroke={WARN} />))}
        <Label x={100} y={240} color={MUTED}>
          order
        </Label>
        <Label x={272} y={240} color={MUTED}>
          complexity
        </Label>
        <Label x={444} y={240} color={MUTED}>
          chaos
        </Label>
        <line x1={60} y1={270} x2={500} y2={270} stroke={MUTED} markerEnd="url(#arrow)" markerStart="url(#arrow)" />
      </>
    ),
  },
  attractor: {
    title: "Strange attractor (Lorenz system)",
    caption: "A trajectory of the Lorenz equations (σ = 10, ρ = 28, β = 8/3), computed here and projected onto the x–z plane. It never repeats yet stays on a bounded, butterfly-shaped set.",
    draw: () => <path d={lorenzPath()} fill="none" stroke={A1} strokeWidth={0.6} strokeOpacity={0.85} />,
  },
  "adaptive-agents": {
    title: "Adaptive agents",
    caption: "Agents act on an environment, observe the results and adjust their rules; the environment itself is partly made of the other adapting agents.",
    draw: () => (
      <>
        <ellipse cx={280} cy={150} rx={240} ry={120} fill="none" stroke={LINE} strokeDasharray="6 5" />
        <Label x={280} y={46} color={MUTED}>
          environment (including other agents)
        </Label>
        {([[170, 120], [280, 190], [390, 120]] as const).map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={26} fill="var(--color-bg)" stroke={A1} strokeWidth={1.5} />
            <Label x={x} y={y + 4}>
              agent
            </Label>
          </g>
        ))}
        <path d="M196,120 L364,120" stroke={MUTED} markerEnd="url(#arrow)" markerStart="url(#arrow)" />
        <path d="M185,142 L262,176" stroke={MUTED} markerEnd="url(#arrow)" markerStart="url(#arrow)" />
        <path d="M375,142 L298,176" stroke={MUTED} markerEnd="url(#arrow)" markerStart="url(#arrow)" />
        <Label x={280} y={250} color={WARN}>
          act → observe → adapt rules
        </Label>
      </>
    ),
  },
  fractal: {
    title: "Fractal (Sierpiński triangle)",
    caption: "A self-similar shape: each part is a scaled copy of the whole. Computed here to five levels of recursion.",
    draw: () => <path d={sierpinski(130, 280, 300, 5).join(" ")} fill={A1} />,
  },
  "self-organization": {
    title: "Self-organisation",
    caption: "Order arises from local interactions without a central controller or external template: here, randomly oriented elements align with their neighbours over time.",
    draw: () => (
      <>
        {Array.from({ length: 25 }, (_, i) => {
          const x = 50 + (i % 5) * 38;
          const y = 70 + Math.floor(i / 5) * 38;
          const a = ((i * 137) % 360) * (Math.PI / 180);
          return <line key={`r${i}`} x1={x - 12 * Math.cos(a)} y1={y - 12 * Math.sin(a)} x2={x + 12 * Math.cos(a)} y2={y + 12 * Math.sin(a)} stroke={A2} strokeWidth={2} markerEnd="url(#arrow-small)" />;
        })}
        <line x1={250} y1={150} x2={310} y2={150} stroke={MUTED} markerEnd="url(#arrow)" />
        <Label x={280} y={138} color={MUTED} size={11}>
          time
        </Label>
        {Array.from({ length: 25 }, (_, i) => {
          const x = 340 + (i % 5) * 38;
          const y = 70 + Math.floor(i / 5) * 38;
          const a = (-20 + ((i * 7) % 9)) * (Math.PI / 180);
          return <line key={`o${i}`} x1={x - 12 * Math.cos(a)} y1={y - 12 * Math.sin(a)} x2={x + 12 * Math.cos(a)} y2={y + 12 * Math.sin(a)} stroke={A1} strokeWidth={2} markerEnd="url(#arrow-small)" />;
        })}
        <Label x={126} y={270} color={MUTED}>
          disordered
        </Label>
        <Label x={416} y={270} color={MUTED}>
          locally aligned
        </Label>
      </>
    ),
  },
  "information-channel": {
    title: "Communication channel",
    caption: "Shannon's model: a source's message is encoded, sent through a channel where noise can corrupt it, and decoded at the receiver.",
    draw: () => (
      <>
        <Box x={10} y={120} w={95} h={50} label="Source" />
        <Box x={125} y={120} w={95} h={50} label="Encoder" />
        <Box x={240} y={120} w={95} h={50} label="Channel" color={A1} />
        <Box x={355} y={120} w={95} h={50} label="Decoder" />
        <Box x={470} y={120} w={80} h={50} label="Receiver" />
        {[105, 220, 335, 450].map((x) => (
          <line key={x} x1={x} y1={145} x2={x + 18} y2={145} stroke={MUTED} markerEnd="url(#arrow)" />
        ))}
        <Box x={240} y={30} w={95} h={44} label="Noise" color={WARN} />
        <line x1={287} y1={74} x2={287} y2={118} stroke={WARN} markerEnd="url(#arrow-warn)" />
      </>
    ),
  },
  scaling: {
    title: "Scaling law",
    caption: "A quantity Y grows as a power of system size N, Y ∝ N^β. β < 1 (sublinear) means economies of scale; β > 1 (superlinear) means increasing returns.",
    draw: () => (
      <>
        <Axes xLabel="log size N" yLabel="log Y" />
        <line x1={60} y1={250} x2={510} y2={50} stroke={A1} strokeWidth={2.2} />
        <line x1={60} y1={250} x2={510} y2={110} stroke={A2} strokeWidth={2.2} />
        <line x1={60} y1={250} x2={510} y2={170} stroke={WARN} strokeWidth={2.2} />
        <Label x={500} y={44} anchor="end" color={A1}>
          β &gt; 1
        </Label>
        <Label x={500} y={104} anchor="end" color={A2}>
          β = 1
        </Label>
        <Label x={500} y={164} anchor="end" color={WARN}>
          β &lt; 1
        </Label>
      </>
    ),
  },
  "fitness-landscape": {
    title: "Fitness landscape",
    caption: "Each possible configuration has a fitness (height). Adaptive search climbs uphill and can get stuck on a local peak lower than the global one.",
    draw: () => (
      <>
        <Axes xLabel="configuration (genotype, strategy …)" yLabel="fitness" />
        <path d="M60,240 C100,240 120,150 160,150 C200,150 210,220 250,220 C300,220 320,60 360,60 C400,60 410,200 450,200 C480,200 490,170 520,170" fill="none" stroke={A1} strokeWidth={2.5} />
        <circle cx={160} cy={150} r={6} fill={WARN} />
        <Label x={160} y={138} color={WARN}>
          local peak
        </Label>
        <Label x={360} y={48} color={A1}>
          global peak
        </Label>
      </>
    ),
  },
  "tipping-point": {
    title: "Tipping point",
    caption: "As conditions change slowly, a system can hold one state until a threshold, then shift abruptly to another; returning may need conditions pushed back much further (hysteresis).",
    draw: () => (
      <>
        <Axes xLabel="slowly changing condition" yLabel="system state" />
        <path d="M60,80 C200,84 300,100 360,140" fill="none" stroke={A1} strokeWidth={2.5} />
        <path d="M360,140 C330,170 250,200 200,210 C180,214 170,215 160,215" fill="none" stroke={MUTED} strokeDasharray="5 4" />
        <path d="M160,215 C280,225 400,235 520,240" fill="none" stroke={A2} strokeWidth={2.5} />
        <line x1={360} y1={142} x2={360} y2={226} stroke={WARN} markerEnd="url(#arrow-warn)" />
        <Label x={372} y={132} anchor="start" color={WARN}>
          tipping point
        </Label>
      </>
    ),
  },
  regulation: {
    title: "Regulation (negative feedback control)",
    caption: "A controller compares a measured output with a set point and acts to reduce the difference, keeping the system near its goal despite disturbances.",
    draw: () => (
      <>
        <Box x={20} y={110} w={90} h={50} label="Set point" />
        <circle cx={150} cy={135} r={16} fill="none" stroke={MUTED} />
        <Label x={150} y={140}>
          Σ
        </Label>
        <Box x={200} y={110} w={110} h={50} label="Controller" color={A1} />
        <Box x={350} y={110} w={100} h={50} label="System" />
        <line x1={110} y1={135} x2={132} y2={135} stroke={MUTED} markerEnd="url(#arrow)" />
        <line x1={166} y1={135} x2={198} y2={135} stroke={MUTED} markerEnd="url(#arrow)" />
        <line x1={310} y1={135} x2={348} y2={135} stroke={MUTED} markerEnd="url(#arrow)" />
        <line x1={450} y1={135} x2={540} y2={135} stroke={MUTED} markerEnd="url(#arrow)" />
        <Box x={330} y={200} w={140} h={44} label="Sensor" />
        <path d="M500,135 L500,222 L472,222" fill="none" stroke={WARN} markerEnd="url(#arrow-warn)" />
        <path d="M330,222 L150,222 L150,153" fill="none" stroke={WARN} markerEnd="url(#arrow-warn)" />
        <Label x={160} y={176} anchor="start" color={WARN} size={12}>
          − measured output
        </Label>
        <Label x={400} y={70} color={MUTED}>
          disturbance ↓
        </Label>
      </>
    ),
  },
  "complexity-measure": {
    title: "Complexity versus randomness",
    caption: "Many proposed complexity measures are low for both perfect order and pure randomness and peak in between, unlike entropy, which keeps rising with disorder.",
    draw: () => (
      <>
        <Axes xLabel="disorder (order → randomness)" yLabel="measure" />
        <path d="M60,255 C200,250 380,70 510,60" fill="none" stroke={A2} strokeWidth={2.2} />
        <path d="M60,255 C170,250 220,70 290,70 C360,70 410,250 510,255" fill="none" stroke={A1} strokeWidth={2.5} />
        <Label x={480} y={54} anchor="end" color={A2}>
          entropy
        </Label>
        <Label x={290} y={60} color={A1}>
          complexity
        </Label>
      </>
    ),
  },
};

export const diagramKeys = Object.keys(DIAGRAMS) as DiagramKey[];

/** A schematic picture of a concept's well-known canonical form, drawn by the site (editorial). */
export function CanonicalDiagram({ kind }: { kind: DiagramKey }) {
  const d = DIAGRAMS[kind];
  const titleId = `diagram-${kind}-title`;
  return (
    <figure className="rounded-lg border border-line bg-panel p-3" data-testid="canonical-diagram">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-labelledby={titleId}>
        <title id={titleId}>{`${d.title}. ${d.caption}`}</title>
        <defs>
          <Arrow />
          <Arrow id="arrow-warn" color={WARN} />
          <marker id="arrow-small" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={MUTED} />
          </marker>
        </defs>
        {d.draw()}
      </svg>
      <figcaption className="mt-3 border-t border-line pt-3 text-sm text-muted">
        <span className="font-semibold text-ink">{d.title}.</span> {d.caption}{" "}
        <span className="text-xs">Schematic drawn by this site (editorial).</span>
      </figcaption>
    </figure>
  );
}

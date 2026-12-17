import Link from "next/link";

/** A node of the concept map. `href` is a site path (no base path), or null when there is no page. */
export type MapNode = { label: string; href: string | null; note?: string };

export type ConceptMapProps = {
  concept: string;
  people: MapNode[];
  domains: MapNode[];
  related: MapNode[];
  eras: MapNode[];
};

const W = 760;
const H = 440;
const CX = W / 2;
const CY = H / 2;
const MAX = 6;

function short(label: string, max = 22): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

type Placed = MapNode & { x: number; y: number; anchor: "start" | "middle" | "end" };

function column(nodes: MapNode[], x: number, anchor: Placed["anchor"]): Placed[] {
  const list = nodes.slice(0, MAX);
  const gap = Math.min(64, (H - 80) / Math.max(1, list.length));
  const top = CY - (gap * (list.length - 1)) / 2;
  return list.map((n, i) => ({ ...n, x, y: top + i * gap, anchor }));
}

function row(nodes: MapNode[], y: number): Placed[] {
  const list = nodes.slice(0, 3);
  const gap = 200;
  const left = CX - (gap * (list.length - 1)) / 2;
  return list.map((n, i) => ({ ...n, x: left + i * gap, y, anchor: "middle" }));
}

const GROUP = {
  people: { color: "var(--color-node-researcher)", label: "Originators and linked people" },
  domains: { color: "var(--color-node-domain)", label: "Domains" },
  related: { color: "var(--color-node-concept)", label: "Related concepts" },
  eras: { color: "var(--color-node-contribution)", label: "Map eras (approximate periods)" },
} as const;

/**
 * A diagram generated from the atlas data for one concept: who is linked to it,
 * which domains place it, which concepts are related through the data, and the
 * approximate map eras of its historical contributions. Nothing in it is drawn by hand.
 * The SVG is decorative for assistive technology; the same links are listed below it.
 */
export function ConceptMap({ concept, people, domains, related, eras }: ConceptMapProps) {
  const groups = {
    people: column(people, 175, "end"),
    related: column(related, W - 175, "start"),
    domains: row(domains, 46),
    eras: row(eras, H - 40),
  };
  const entries = Object.entries(groups) as [keyof typeof GROUP, Placed[]][];

  return (
    <figure className="rounded-lg border border-line bg-panel p-3" data-testid="concept-map">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden focusable="false">
        {entries.flatMap(([key, nodes]) =>
          nodes.map((n) => (
            <line
              key={`edge-${key}-${n.label}`}
              x1={CX}
              y1={CY}
              x2={n.anchor === "end" ? n.x + 8 : n.anchor === "start" ? n.x - 8 : n.x}
              y2={key === "domains" ? n.y + 10 : key === "eras" ? n.y - 14 : n.y}
              stroke={GROUP[key].color}
              strokeOpacity={0.35}
              strokeWidth={1.2}
            />
          )),
        )}
        <g>
          <rect x={CX - 120} y={CY - 26} width={240} height={52} rx={10} fill="var(--color-bg)" stroke="var(--color-accent)" strokeWidth={1.5} />
          <text x={CX} y={CY + 6} textAnchor="middle" fill="var(--color-ink)" fontSize={17} fontFamily="var(--font-serif, serif)">
            {short(concept, 28)}
          </text>
        </g>
        {entries.flatMap(([key, nodes]) =>
          nodes.map((n) => (
            <g key={`node-${key}-${n.label}`}>
              <circle cx={n.anchor === "end" ? n.x + 8 : n.anchor === "start" ? n.x - 8 : n.x} cy={key === "domains" ? n.y + 10 : key === "eras" ? n.y - 14 : n.y} r={4.5} fill={GROUP[key].color} />
              <text
                x={n.anchor === "end" ? n.x - 2 : n.anchor === "start" ? n.x + 2 : n.x}
                y={key === "domains" ? n.y - 2 : key === "eras" ? n.y + 4 : n.y + 4}
                textAnchor={n.anchor}
                fill="var(--color-ink)"
                fontSize={13}
              >
                {short(n.label)}
              </text>
            </g>
          )),
        )}
        {groups.people.length === 0 ? (
          <text x={175} y={CY + 4} textAnchor="end" fill="var(--color-muted)" fontSize={12}>
            no linked people recorded
          </text>
        ) : null}
        {groups.eras.length === 0 ? (
          <text x={CX} y={H - 36} textAnchor="middle" fill="var(--color-muted)" fontSize={12}>
            no map era recorded
          </text>
        ) : null}
      </svg>
      <figcaption className="mt-3 border-t border-line pt-3 text-xs text-muted">
        <p className="mb-3">Concept map generated from the atlas data (links, domains and map eras recorded for this concept). It is not a scientific diagram of the concept itself.</p>
        <dl className="grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">
          {entries.map(([key, nodes]) => (
            <div key={key}>
              <dt className="mb-1 flex items-center gap-1.5 font-mono text-[0.68rem] uppercase tracking-widest">
                <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: GROUP[key].color }} />
                {GROUP[key].label}
              </dt>
              <dd>
                {nodes.length === 0 ? (
                  <span>None recorded</span>
                ) : (
                  <ul className="flex flex-wrap gap-x-3 gap-y-1">
                    {nodes.map((n) => (
                      <li key={n.label}>
                        {n.href ? (
                          <Link href={n.href} className="text-ink underline-offset-2 hover:text-accent hover:underline">
                            {n.label}
                          </Link>
                        ) : (
                          <span className="text-ink">{n.label}</span>
                        )}
                        {n.note ? <span className="text-muted"> ({n.note})</span> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </figcaption>
    </figure>
  );
}

import Link from "next/link";

export interface PreviewNode {
  id: string;
  label: string;
  href: string;
  type: "concept" | "domain" | "researcher";
}

const COLOR = { concept: "#B8E39B", domain: "#89C8CE", researcher: "#E8C27A" };

/**
 * Static radial drawing of one real neighbourhood of the knowledge graph:
 * a concept, its domains and the people the workbook links to it.
 */
export function GraphPreview({ center, neighbors }: { center: PreviewNode; neighbors: PreviewNode[] }) {
  const size = 420;
  const c = size / 2;
  const radius = 150;
  const placed = neighbors.map((n, i) => {
    const angle = (i / neighbors.length) * Math.PI * 2 - Math.PI / 2;
    return { ...n, x: c + radius * Math.cos(angle), y: c + radius * Math.sin(angle), angle };
  });
  return (
    <figure>
      <svg viewBox={`-90 0 ${size + 180} ${size}`} className="h-auto w-full" role="img" aria-label={`Graph neighbourhood of ${center.label}: ${neighbors.map((n) => n.label).join(", ")}`}>
        {placed.map((n) => (
          <line key={`l-${n.id}`} x1={c} y1={c} x2={n.x} y2={n.y} stroke="#2C414A" strokeWidth="1.4" />
        ))}
        {placed.map((n) => {
          const right = Math.cos(n.angle) >= 0;
          return (
            <Link key={n.id} href={n.href} aria-label={`${n.label} (${n.type})`}>
              <circle cx={n.x} cy={n.y} r={n.type === "domain" ? 9 : 7} fill={COLOR[n.type]} />
              <text x={n.x + (right ? 13 : -13)} y={n.y + 4} textAnchor={right ? "start" : "end"} fontSize="11.5" fill="#EDF2ED" className="font-sans">
                {n.label.length > 26 ? `${n.label.slice(0, 25)}…` : n.label}
              </text>
            </Link>
          );
        })}
        <Link href={center.href} aria-label={`${center.label} (concept)`}>
          <circle cx={c} cy={c} r={16} fill={COLOR.concept} />
          <circle cx={c} cy={c} r={24} fill="none" stroke={COLOR.concept} strokeOpacity="0.3" />
          <text x={c} y={c + 44} textAnchor="middle" fontSize="13" fontWeight="600" fill="#EDF2ED" className="font-sans">
            {center.label}
          </text>
        </Link>
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono text-[0.68rem] text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: COLOR.concept }} /> Concept</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: COLOR.domain }} /> Domain</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: COLOR.researcher }} /> Researcher</span>
        <span>· real links from the atlas data</span>
      </figcaption>
    </figure>
  );
}

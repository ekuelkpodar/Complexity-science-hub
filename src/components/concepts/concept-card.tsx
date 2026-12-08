import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SourceBadge } from "@/components/ui/provenance";

export interface ConceptCardData {
  slug: string;
  name: string;
  source: "workbook" | "supplement";
  order: number;
  domains: { id: string; slug: string; name: string }[];
  originatorText: string | null;
  entryCount: number;
  historyCount: number;
  researcherCount: number;
}

export function ConceptCard({ concept, headingLevel = "h3" }: { concept: ConceptCardData; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <article className="group relative flex h-full flex-col rounded-lg border border-line bg-panel p-4 transition-colors hover:border-accent/50">
      <Heading className="text-lg font-semibold leading-snug text-ink">
        <Link href={`/concepts/${concept.slug}`} className="after:absolute after:inset-0 after:rounded-lg">
          {concept.name}
        </Link>
      </Heading>
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Scientific domains">
        {concept.domains.map((d) => (
          <li key={d.id}>
            <Badge variant="teal">{d.name}</Badge>
          </li>
        ))}
        {concept.source === "supplement" ? (
          <li>
            <SourceBadge source={concept.source} />
          </li>
        ) : null}
      </ul>
      <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-muted">
        {concept.originatorText ? (
          <>
            <span className="font-mono text-[0.68rem] uppercase tracking-widest text-muted/80">Originator note · </span>
            {concept.originatorText}
          </>
        ) : (
          <span className="italic text-muted/70">No originator note recorded.</span>
        )}
      </p>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
        <dl className="flex gap-4 font-mono text-[0.68rem] text-muted">
          <div className="flex gap-1">
            <dt>Source entries</dt>
            <dd className="text-ink">{concept.entryCount}</dd>
          </div>
          <div className="flex gap-1">
            <dt>Historical</dt>
            <dd className="text-ink">{concept.historyCount}</dd>
          </div>
        </dl>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
          Explore concept <ArrowUpRight aria-hidden className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>
    </article>
  );
}

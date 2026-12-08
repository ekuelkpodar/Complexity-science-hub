import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ProvenanceList, SourceBadge } from "@/components/ui/provenance";
import type { SourceProvenance } from "@/types";

export interface HistoryCardData {
  id: string;
  source: "workbook" | "supplement";
  trackSlug: string | null;
  trackLabel: string | null;
  mapConcept: string | null;
  concept: { slug: string; name: string } | null;
  originatorName: string | null;
  researcherSlug: string | null;
  contribution: string | null;
  era: string | null;
  eraSortKey: number | null;
  provenance: SourceProvenance[];
}

/** One Map Originators row or supplement history row. Era labels are shown verbatim and marked approximate. */
export function HistoryCard({ record, highlighted }: { record: HistoryCardData; highlighted?: boolean }) {
  return (
    <article
      id={record.id}
      className={`scroll-mt-28 rounded-lg border bg-panel p-4 ${highlighted ? "border-accent ring-1 ring-accent" : "border-line"}`}
      data-testid="history-card"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {record.era ? (
          record.source === "supplement" ? (
            <Badge variant="accent" title="Approximate decade of the cited work, assigned in the editorial supplement; not a birth date">
              Era · {record.era}
            </Badge>
          ) : (
            <Badge variant="accent" title="Approximate period assigned to this placement on the source map; not a birth, discovery or publication date">
              Map era · {record.era}
            </Badge>
          )
        ) : null}
        <SourceBadge source={record.source} />
        {record.trackLabel ? <Badge variant="teal">Track {record.trackLabel}</Badge> : null}
      </div>
      <h3 className="mt-2.5 font-sans text-[0.95rem] font-semibold leading-snug text-ink">{record.contribution ?? "—"}</h3>
      <dl className="mt-2 space-y-1 text-sm text-muted">
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted/80">Figure</dt>
          <dd className="text-ink">
            {record.originatorName && record.researcherSlug ? (
              <Link href={`/researchers/${record.researcherSlug}`} className="underline-offset-4 hover:text-accent hover:underline">
                {record.originatorName}
              </Link>
            ) : (
              <span className="italic text-muted">None named in the source</span>
            )}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted/80">{record.source === "supplement" ? "Topic" : "On map"}</dt>
          <dd>{record.mapConcept ?? "—"}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted/80">Concept</dt>
          <dd>
            {record.concept ? (
              <Link href={`/concepts/${record.concept.slug}`} className="text-accent underline-offset-4 hover:underline">
                {record.concept.name}
              </Link>
            ) : (
              <span className="italic">No matching atlas concept recorded</span>
            )}
          </dd>
        </div>
      </dl>
      <ProvenanceList items={record.provenance} className="mt-3" />
    </article>
  );
}

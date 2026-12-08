import { Suspense } from "react";
import { OriginatorExplorer } from "@/components/concepts/originator-explorer";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { conceptById, originators, pick, researcherById, stats } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Concept Originators",
  description: `${stats.originatorRecords} attribution records naming the originators and key figures behind complex systems concepts, searchable by concept and by person.`,
  path: "/originators",
});

export default function OriginatorsPage() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Attribution"
        title="Concept Originators"
        crumbs={[{ label: "Originators" }]}
        description={
          <>
            {stats.originatorRecords} attribution records: {stats.workbook.originatorRecords} from the workbook&apos;s Concept Originators sheet, whose own column heading describes them
            as “general knowledge, not from the map”, and {stats.supplement.originatorRecords} from the editorial supplement, labelled as such. Most ideas in science have several
            contributors, and many notes list more than one. The text is reproduced as written and has not been independently verified. Names shown as links are exact matches to a person
            elsewhere in the atlas.
          </>
        }
      />
      <Suspense fallback={<p className="text-sm text-muted">Loading originator records…</p>}>
        <OriginatorExplorer
          records={originators.map((o) => ({
            id: o.id,
            source: o.source,
            conceptName: o.conceptName,
            conceptSlug: o.conceptId ? (conceptById.get(o.conceptId)?.slug ?? null) : null,
            text: o.text,
            attributions: o.attributions,
            people: pick(researcherById, o.mentionedResearcherIds).map((p) => ({ slug: p.slug, name: p.name })),
            provenance: o.provenance,
          }))}
        />
      </Suspense>
    </PageShell>
  );
}

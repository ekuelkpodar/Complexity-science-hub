import { Suspense } from "react";
import { ConceptAtlas } from "@/components/concepts/concept-atlas";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { concepts, domains, metadata as dataset, stats } from "@/lib/data";
import { toConceptCard } from "@/lib/data/cards";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Concept Atlas",
  description: `A searchable encyclopedia of ${stats.distinctConcepts} complex systems concepts across ${stats.domains} scientific domains, with source provenance for every entry.`,
  path: "/concepts",
});

export default function ConceptsPage() {
  return (
    <PageShell wide>
      <PageHeader
        eyebrow="Encyclopedia"
        title="Concept Atlas"
        crumbs={[{ label: "Concept Atlas" }]}
        description={
          <>
            {stats.distinctConcepts} distinct concepts: {stats.workbook.concepts} drawn from {stats.workbook.conceptEntries} workbook entries, and {stats.supplement.concepts} added from an
            editorial supplement and labelled as such. Concepts listed under more than one domain appear once, with every source entry preserved on their page.
          </>
        }
      />
      <Suspense fallback={<p className="text-sm text-muted">Loading concepts…</p>}>
        <ConceptAtlas
          concepts={concepts.map(toConceptCard)}
          domains={domains.map((d) => ({ id: d.id, slug: d.slug, order: d.order, name: d.name, count: d.conceptIds.length }))}
          workbook={dataset.workbook}
        />
      </Suspense>
    </PageShell>
  );
}

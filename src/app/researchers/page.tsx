import { Suspense } from "react";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { ResearcherDirectory } from "@/components/researchers/researcher-directory";
import { metadata as dataset, researchers, stats } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Researchers",
  description: `Directory of ${stats.researcherProfiles} researcher profiles in complex systems science, plus ${stats.mapOnlyFigures} further figures named on the source map, searchable by name, group and field.`,
  path: "/researchers",
});

export default function ResearchersPage() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Directory"
        title="Researchers"
        crumbs={[{ label: "Researchers" }]}
        description={
          <>
            {stats.researcherProfiles} profiles with group, field and key contribution: {stats.workbook.researcherProfiles} from the workbook&apos;s People sheet and{" "}
            {stats.supplement.researcherProfiles} from the editorial supplement, labelled as such. A further {stats.mapOnlyFigures} people are named only in the workbook&apos;s Map
            Originators sheet; they have pages listing their map contributions but no profile fields. Names are matched across sources only when identical.
          </>
        }
      />
      <Suspense fallback={<p className="text-sm text-muted">Loading directory…</p>}>
        <ResearcherDirectory
          researchers={researchers.map((r) => ({
            slug: r.slug,
            name: r.name,
            kind: r.kind,
            profileSource: r.profileSource,
            group: r.group,
            field: r.field,
            contribution: r.contribution,
            conceptCount: r.conceptIds.length,
            historyCount: r.historicalContributionIds.length,
          }))}
          groups={dataset.researchGroups}
          fields={dataset.researchFields}
        />
      </Suspense>
    </PageShell>
  );
}

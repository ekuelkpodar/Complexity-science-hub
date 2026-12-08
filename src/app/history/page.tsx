import { Suspense } from "react";
import { HistoryExplorer } from "@/components/history/history-explorer";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { history, metadata as dataset, stats, tracks } from "@/lib/data";
import { toHistoryCard } from "@/lib/data/cards";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "History of Complexity Science",
  description: `${stats.historicalContributions} historical contributions across ${stats.tracks} research tracks — mathematics, systems, complexity, cybernetics, and AI & computation — from the 1940s to the 2010s.`,
  path: "/history",
});

export default function HistoryPage() {
  return (
    <PageShell wide>
      <PageHeader
        eyebrow="Historical intelligence"
        title="History"
        crumbs={[{ label: "History" }]}
        description={
          <>
            {stats.historicalContributions} contributions in {stats.tracks} research tracks: {stats.workbook.historicalContributions} from the workbook&apos;s Map Originators sheet and{" "}
            {stats.supplement.historicalContributions} from the editorial supplement, labelled as such. <strong className="font-semibold text-ink">Reading the eras:</strong> for workbook
            rows, each era is the approximate period under which a topic is placed on the source map. It is not the date of a person&apos;s birth, of a discovery or of a publication —
            several figures were active long before or after the era their topic is filed under — and it is shown exactly as recorded, without correction. For supplement rows, the era is
            the approximate decade of the cited work.
          </>
        }
      />
      <Suspense fallback={<p className="text-sm text-muted">Loading history…</p>}>
        <HistoryExplorer
          records={history.map(toHistoryCard)}
          tracks={tracks.map((t) => ({ slug: t.slug, label: t.sourceLabel, count: t.contributionIds.length }))}
          eras={dataset.eras}
        />
      </Suspense>
    </PageShell>
  );
}

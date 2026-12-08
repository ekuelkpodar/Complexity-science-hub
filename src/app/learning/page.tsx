import Link from "next/link";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { PathProgress } from "@/components/learning/progress";
import { conceptsByNames } from "@/lib/data";
import { learningPaths, STAGES } from "@/lib/data/learning";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Learning Paths",
  description: `${learningPaths.length} structured learning paths through complex systems science, from an introduction to complex systems to network science, chaos, cybernetics and resilience.`,
  path: "/learning",
});

export default function LearningPage() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Education"
        title="Learning Paths"
        crumbs={[{ label: "Learning Paths" }]}
        description={
          <>
            Suggested orders for reading the atlas, in beginner, intermediate and advanced stages.{" "}
            <strong className="font-semibold text-ink">These are editorial recommendations, not formal academic prerequisites.</strong> Every step is a concept from the source workbook.
          </>
        }
      />
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {learningPaths.map((path) => {
          const slugs = STAGES.flatMap((s) => conceptsByNames(path.stages[s.key]).map((c) => c.slug));
          return (
            <li key={path.slug} className="relative flex flex-col rounded-lg border border-line bg-panel p-5 transition-colors hover:border-accent/60">
              <h2 className="text-lg font-semibold leading-snug text-ink">
                <Link href={`/learning/${path.slug}`} className="after:absolute after:inset-0 after:rounded-lg" data-testid="learning-path-link">
                  {path.title}
                </Link>
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{path.summary}</p>
              <dl className="mt-4 flex gap-4 font-mono text-[0.68rem] text-muted">
                {STAGES.map((s) => (
                  <div key={s.key}>
                    <dt className="inline">{s.label} </dt>
                    <dd className="inline text-ink">{conceptsByNames(path.stages[s.key]).length}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4">
                <PathProgress path={path.slug} slugs={slugs} />
              </div>
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}

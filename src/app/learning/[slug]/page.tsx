import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { PathChecklist } from "@/components/learning/progress";
import { Section } from "@/components/ui/card";
import { SimulationLinks } from "@/components/ui/entity-links";
import { conceptsByNames, domainById } from "@/lib/data";
import { getLearningPath, learningPaths, STAGES } from "@/lib/data/learning";
import { pageMetadata } from "@/lib/seo";
import { simulations } from "@/lib/simulations/registry";

export const dynamicParams = false;

export function generateStaticParams() {
  return learningPaths.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const path = getLearningPath((await params).slug);
  if (!path) return {};
  return pageMetadata({ title: `${path.title} — learning path`, description: path.summary, path: `/learning/${path.slug}` });
}

export default async function LearningPathPage({ params }: { params: Promise<{ slug: string }> }) {
  const path = getLearningPath((await params).slug);
  if (!path) notFound();
  const stages = STAGES.map((s) => ({
    key: s.key,
    label: s.label,
    concepts: conceptsByNames(path.stages[s.key]).map((c) => ({ slug: c.slug, name: c.name, domain: domainById.get(c.domainIds[0] ?? "")?.name ?? "" })),
  }));
  const sims = simulations.filter((s) => path.simulationSlugs.includes(s.slug));

  return (
    <PageShell>
      <PageHeader
        eyebrow="Learning path"
        title={path.title}
        crumbs={[{ label: "Learning Paths", href: "/learning" }, { label: path.title }]}
        description={
          <>
            {path.summary} <span className="text-ink">The sequence is an editorial suggestion, not a formal prerequisite chain.</span>
          </>
        }
      />
      <div className="grid gap-10 [&>*]:min-w-0 lg:grid-cols-[minmax(0,1fr)_340px]">
        <PathChecklist path={path.slug} stages={stages} />
        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
          {sims.length > 0 ? (
            <Section title="Try it in the laboratory">
              <div className="[&_ul]:grid-cols-1">
                <SimulationLinks items={sims} />
              </div>
            </Section>
          ) : null}
          <div className="rounded-lg border border-line bg-panel p-4 text-sm leading-relaxed text-muted">
            Concept pages currently carry attribution notes, linked people and sources from the workbook — not full explanations. Use the reference links on each page, and the{" "}
            <a href="/resources" className="text-accent underline underline-offset-2">
              research resources
            </a>
            , for study material.
          </div>
        </aside>
      </div>
    </PageShell>
  );
}

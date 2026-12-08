import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { SimulationHost } from "@/components/simulations/simulation-host";
import { Section } from "@/components/ui/card";
import { PillLinks } from "@/components/ui/entity-links";
import { Tex } from "@/components/ui/math";
import { conceptsByNames } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";
import { getSimulation, simulations } from "@/lib/simulations/registry";

export const dynamicParams = false;

export function generateStaticParams() {
  return simulations.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const sim = getSimulation((await params).slug);
  if (!sim) return {};
  return pageMetadata({ title: `${sim.title} — interactive simulation`, description: sim.summary, path: `/simulations/${sim.slug}` });
}

export default async function SimulationPage({ params }: { params: Promise<{ slug: string }> }) {
  const sim = getSimulation((await params).slug);
  if (!sim) notFound();
  const related = conceptsByNames(sim.relatedConceptNames);

  return (
    <PageShell wide>
      <PageHeader eyebrow="Simulation" title={sim.title} crumbs={[{ label: "Simulation Laboratory", href: "/simulations" }, { label: sim.title }]} description={sim.summary} />

      <section aria-label="Interactive simulation" className="mb-12">
        <SimulationHost slug={sim.slug} />
      </section>

      <div className="grid gap-10 [&>*]:min-w-0 lg:grid-cols-2">
        <Section id="explanation" title="Scientific explanation">
          <div className="prose-atlas space-y-4">
            {sim.explanation.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          {sim.equations.map((eq) => (
            <figure key={eq.label} className="mt-5 rounded-lg border border-line bg-panel px-4 py-3">
              <Tex tex={eq.tex} block />
              <figcaption className="mt-1 text-xs text-muted">{eq.label}</figcaption>
            </figure>
          ))}
        </Section>

        <Section id="parameters" title="Parameters">
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Parameters of {sim.title}</caption>
              <thead className="bg-panel font-mono text-[0.68rem] uppercase tracking-widest text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2">Parameter</th>
                  <th scope="col" className="px-3 py-2">Meaning</th>
                  <th scope="col" className="px-3 py-2">Range</th>
                </tr>
              </thead>
              <tbody>
                {sim.parameters.map((p) => (
                  <tr key={p.name} className="border-t border-line align-top">
                    <th scope="row" className="px-3 py-2 font-medium text-ink">
                      {p.name} {p.symbol ? <Tex tex={p.symbol} /> : null}
                    </th>
                    <td className="px-3 py-2 text-muted">{p.description}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-muted">{p.range}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="assumptions" title="Model assumptions">
          <ul className="space-y-2 text-sm leading-relaxed text-muted">
            {sim.assumptions.map((a) => (
              <li key={a} className="flex gap-2.5">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent-2" />
                {a}
              </li>
            ))}
          </ul>
        </Section>

        <Section id="limitations" title="Limitations">
          <ul className="space-y-2 text-sm leading-relaxed text-muted">
            {sim.limitations.map((a) => (
              <li key={a} className="flex gap-2.5">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-warn" />
                {a}
              </li>
            ))}
          </ul>
        </Section>
      </div>

      {related.length > 0 ? (
        <Section id="concepts" title="Related concepts in the atlas" description="Editorial pairing; follow a concept for its domains, attribution notes and sources." className="mt-12">
          <PillLinks label="Related concepts" items={related.map((c) => ({ href: `/concepts/${c.slug}`, label: c.name }))} />
        </Section>
      ) : null}
    </PageShell>
  );
}

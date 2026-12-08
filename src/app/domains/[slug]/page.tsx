import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ConceptCollection } from "@/components/concepts/concept-collection";
import { HistoryCard } from "@/components/history/history-card";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { AwaitingContent, Section } from "@/components/ui/card";
import { PillLinks, SimulationLinks } from "@/components/ui/entity-links";
import { ProvenanceList } from "@/components/ui/provenance";
import { conceptById, domainHistory, domainResearchers, domains, getDomain, metadata as dataset, pick, relatedDomains } from "@/lib/data";
import { toConceptCard, toHistoryCard } from "@/lib/data/cards";
import { simulationsForDomain } from "@/lib/data/editorial";
import { pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return domains.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const domain = getDomain((await params).slug);
  if (!domain) return {};
  const names = pick(conceptById, domain.conceptIds).slice(0, 6).map((c) => c.name);
  return pageMetadata({
    title: domain.name,
    description: `${domain.name}: ${domain.conceptIds.length} complex systems concepts including ${names.join(", ")}.`,
    path: `/domains/${domain.slug}`,
  });
}

export default async function DomainPage({ params }: { params: Promise<{ slug: string }> }) {
  const domain = getDomain((await params).slug);
  if (!domain) notFound();

  const domainConcepts = pick(conceptById, domain.conceptIds);
  const people = domainResearchers(domain);
  const historyRecords = domainHistory(domain);
  const related = relatedDomains(domain);
  const sims = simulationsForDomain(domain);
  const previous = domains.find((d) => d.order === domain.order - 1);
  const next = domains.find((d) => d.order === domain.order + 1);

  return (
    <PageShell>
      <PageHeader eyebrow={`Domain ${String(domain.order).padStart(2, "0")} of ${domains.length}`} title={domain.name} crumbs={[{ label: "Scientific Domains", href: "/domains" }, { label: domain.name }]}>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 font-mono text-xs text-muted">
          <div>
            <dt className="inline">Concepts </dt>
            <dd className="inline text-ink">{domainConcepts.length}</dd>
          </div>
          <div>
            <dt className="inline">Linked people </dt>
            <dd className="inline text-ink">{people.length}</dd>
          </div>
          <div>
            <dt className="inline">Historical contributions </dt>
            <dd className="inline text-ink">{historyRecords.length}</dd>
          </div>
        </dl>
      </PageHeader>

      <div className="space-y-12">
        <Section id="overview" title="Overview">
          <AwaitingContent>The workbook gives this domain a title and a list of concepts but no descriptive overview. None has been written in its place.</AwaitingContent>
        </Section>

        <Section id="concepts" title="Concepts">
          <ConceptCollection concepts={domainConcepts.map(toConceptCard)} />
        </Section>

        <Section id="researchers" title="Associated researchers" description="People the workbook links to at least one concept in this domain, either through a Map Originators row or by an exact-name mention in an originator note.">
          <PillLinks
            label="Associated researchers"
            empty="The workbook links no named people to concepts in this domain."
            items={people.map((r) => ({ href: `/researchers/${r.slug}`, label: r.name }))}
          />
        </Section>

        <Section id="history" title="Historical contributions" description="Map Originators rows matched to concepts in this domain. Era labels are approximate map periods, not dates.">
          {historyRecords.length === 0 ? (
            <p className="text-sm text-muted">No Map Originators rows are matched to concepts in this domain.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {historyRecords.map((h) => (
                <HistoryCard key={h.id} record={toHistoryCard(h)} />
              ))}
            </div>
          )}
        </Section>

        <Section id="related" title="Related domains" description="Domains that list one or more of the same concepts.">
          {related.length === 0 ? (
            <p className="text-sm text-muted">No concept in this domain is also listed under another domain.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {related.map(({ domain: other, shared }) => (
                <li key={other.id} className="rounded-lg border border-line bg-panel p-4">
                  <Link href={`/domains/${other.slug}`} className="font-semibold text-ink hover:text-accent hover:underline">
                    {other.order}. {other.name}
                  </Link>
                  <p className="mt-1.5 text-sm text-muted">
                    Shared:{" "}
                    {shared.map((c, i) => (
                      <span key={c.id}>
                        {i > 0 ? ", " : ""}
                        <Link href={`/concepts/${c.slug}`} className="text-accent-2 hover:underline">
                          {c.name}
                        </Link>
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {sims.length > 0 ? (
          <Section id="simulations" title="Relevant simulations" description="Interactive models editorially paired with concepts in this domain.">
            <SimulationLinks items={sims} />
          </Section>
        ) : null}

        <Section id="sources" title="Source references">
          <p className="mb-3 text-sm text-muted">
            Heading “{domain.sourceLabel}” in {dataset.workbook}; its {domain.entryCount} concept rows follow in rows {domainConcepts[0]?.sourceEntries.find((e) => e.domainId === domain.id)?.row}–
            {Math.max(...domainConcepts.flatMap((c) => c.sourceEntries.filter((e) => e.domainId === domain.id).map((e) => e.row)))}.
          </p>
          <ProvenanceList items={domain.provenance} />
        </Section>

        <nav aria-label="Adjacent domains" className="flex flex-wrap justify-between gap-3 border-t border-line pt-6 text-sm">
          {previous ? (
            <Link href={`/domains/${previous.slug}`} className="inline-flex items-center gap-2 text-muted hover:text-accent">
              <ArrowLeft aria-hidden className="size-4" /> {previous.order}. {previous.name}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/domains/${next.slug}`} className="inline-flex items-center gap-2 text-muted hover:text-accent">
              {next.order}. {next.name} <ArrowRight aria-hidden className="size-4" />
            </Link>
          ) : null}
        </nav>
      </div>
    </PageShell>
  );
}

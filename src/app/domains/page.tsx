import Link from "next/link";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { DomainBarChart } from "@/components/charts/domain-bar-chart";
import { domainResearchers, domains, stats } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Scientific Domains",
  description: `The ${stats.domains} scientific domains of complex systems science used to organise the atlas, from foundations and dynamical systems to networks, biology, economics and cybernetics.`,
  path: "/domains",
});

export default function DomainsPage() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Taxonomy"
        title="Scientific Domains"
        crumbs={[{ label: "Scientific Domains" }]}
        description={`The workbook organises its concepts under ${stats.domains} numbered headings. Names and order are reproduced exactly.`}
      />
      <section aria-labelledby="domain-chart-title" className="mb-10 rounded-lg border border-line bg-panel p-4 sm:p-6">
        <h2 id="domain-chart-title" className="eyebrow mb-4">
          Concepts per domain
        </h2>
        <DomainBarChart data={domains.map((d) => ({ order: d.order, name: d.name, concepts: d.conceptIds.length }))} />
      </section>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {domains.map((d) => (
          <li key={d.id}>
            <Link href={`/domains/${d.slug}`} className="flex h-full flex-col rounded-lg border border-line bg-panel p-5 transition-colors hover:border-accent/60">
              <span className="font-mono text-xs text-accent-2">{String(d.order).padStart(2, "0")}</span>
              <h2 className="mt-1 text-lg font-semibold leading-snug text-ink">{d.name}</h2>
              <p className="mt-auto pt-4 font-mono text-[0.7rem] text-muted">
                {d.conceptIds.length} concepts · {domainResearchers(d).length} linked people
              </p>
            </Link>
          </li>
        ))}
      </ol>
    </PageShell>
  );
}

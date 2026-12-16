import Link from "next/link";
import { ArrowRight, Atom, BookOpen, FlaskConical, History, Layers, Network, Quote, Users } from "lucide-react";
import { ConceptCard } from "@/components/concepts/concept-card";
import { GraphPreview, type PreviewNode } from "@/components/home/graph-preview";
import { HeroNetwork } from "@/components/home/hero-network";
import { Reveal } from "@/components/home/reveal";
import { SearchButton } from "@/components/search/search-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { conceptsByNames, domainById, domains, getConceptByName, history, metadata as dataset, pick, profiledResearchers, researcherById, stats } from "@/lib/data";
import { toConceptCard } from "@/lib/data/cards";
import { FEATURED_CONCEPT_NAMES } from "@/lib/data/featured";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";
import { simulations } from "@/lib/simulations/registry";

export const metadata = { ...pageMetadata({ title: site.name, description: site.description, path: "/" }), title: { absolute: `${site.name} — ${site.tagline}` } };

function SectionHeading({ eyebrow, title, href, linkLabel, children }: { eyebrow: string; title: string; href?: string; linkLabel?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow mb-1.5">{eyebrow}</p>
        <h2 className="text-2xl font-semibold text-ink sm:text-[1.7rem]">{title}</h2>
        {children ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{children}</p> : null}
      </div>
      {href ? (
        <Link href={href} className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline">
          {linkLabel} <ArrowRight aria-hidden className="size-4" />
        </Link>
      ) : null}
    </div>
  );
}

export default function HomePage() {
  const featured = conceptsByNames(FEATURED_CONCEPT_NAMES);

  // First profile listed under each research group of the People sheet.
  const featuredResearchers = dataset.researchGroups
    .map((group) => profiledResearchers.find((r) => r.group === group))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  // First Map Originators row recorded for each map era, in era order.
  const milestones = dataset.eras.map((era) => history.find((h) => h.era === era.label && h.originatorName)).filter((h): h is NonNullable<typeof h> => Boolean(h));

  const previewConcept = getConceptByName("Complex Adaptive Systems") ?? featured[0];
  const previewNeighbors: PreviewNode[] = previewConcept
    ? [
        ...pick(domainById, previewConcept.domainIds).map((d) => ({ id: d.id, label: d.name, href: `/domains/${d.slug}`, type: "domain" as const })),
        ...pick(researcherById, previewConcept.researcherIds).slice(0, 9).map((r) => ({ id: r.id, label: r.name, href: `/researchers/${r.slug}`, type: "researcher" as const })),
      ]
    : [];

  const statItems = [
    { label: "Distinct concepts", value: stats.distinctConcepts, href: "/concepts", icon: Atom },
    { label: "Scientific domains", value: stats.domains, href: "/domains", icon: Layers },
    { label: "Researcher profiles", value: stats.researcherProfiles, href: "/researchers", icon: Users },
    { label: "Historical contributions", value: stats.historicalContributions, href: "/history", icon: History },
    { label: "Originator records", value: stats.originatorRecords, href: "/originators", icon: Quote },
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div aria-hidden className="grid-backdrop absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_78%)]" />
        <div className="relative mx-auto grid max-w-7xl gap-8 [&>*]:min-w-0 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:py-20">
          <div>
            <p className="eyebrow mb-4">An atlas of complex systems science</p>
            <h1 className="text-4xl font-semibold leading-[1.08] text-ink sm:text-5xl lg:text-[3.4rem]">{site.name}</h1>
            <p className="mt-3 font-serif text-xl text-accent sm:text-2xl">{site.tagline}</p>
            <p className="mt-5 max-w-xl text-[1.02rem] leading-relaxed text-muted">{site.description}</p>
            <div className="mt-7 max-w-xl">
              <SearchButton variant="hero" placeholder={`Search ${stats.distinctConcepts} concepts, researchers and history…`} />
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button asChild variant="primary" size="lg">
                <Link href="/concepts">
                  Explore Concepts <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/graph">
                  <Network aria-hidden /> Explore Knowledge Graph
                </Link>
              </Button>
            </div>
          </div>
          <div className="min-h-[300px] lg:min-h-[420px]">
            <HeroNetwork />
          </div>
        </div>
      </section>

      <section aria-label="Atlas statistics" className="border-b border-line bg-panel/50">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 divide-line px-4 sm:px-6 md:grid-cols-5 md:divide-x">
          {statItems.map((s) => (
            <Link key={s.label} href={s.href} className="group flex flex-col gap-1 px-2 py-6 md:px-6" data-testid="home-stat">
              <dt className="order-2 flex items-center gap-1.5 text-xs text-muted group-hover:text-ink">
                <s.icon aria-hidden className="size-3.5 text-accent-2" /> {s.label}
              </dt>
              <dd className="order-1 font-serif text-3xl font-semibold text-ink sm:text-4xl">{s.value.toLocaleString("en-US")}</dd>
            </Link>
          ))}
        </dl>
      </section>

      <div className="mx-auto max-w-7xl space-y-20 px-4 py-16 sm:px-6">
        <section aria-labelledby="featured-concepts">
          <SectionHeading eyebrow="Start here" title="Featured concepts" href="/concepts" linkLabel="All concepts">
            <span id="featured-concepts">Core ideas of the field, each with its domains, attribution notes and source rows.</span>
          </SectionHeading>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((c, i) => (
              <li key={c.id}>
                <Reveal delay={Math.min(i, 5) * 0.04} className="h-full">
                  <ConceptCard concept={toConceptCard(c)} />
                </Reveal>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="home-domains">
          <SectionHeading eyebrow="Taxonomy" title="Explore scientific domains" href="/domains" linkLabel="All domains">
            <span id="home-domains">{stats.workbook.domains} domains in the order the source workbook lists them, followed by {stats.supplement.domains} added from the supplement.</span>
          </SectionHeading>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {domains.map((d) => (
              <li key={d.id}>
                <Link href={`/domains/${d.slug}`} className="flex items-baseline gap-3 rounded-md border border-line bg-panel px-3.5 py-3 transition-colors hover:border-accent/60">
                  <span className="font-mono text-xs text-accent-2">{String(d.order).padStart(2, "0")}</span>
                  <span className="flex-1 text-sm text-ink">{d.name}</span>
                  <span className="font-mono text-[0.7rem] text-muted">{d.conceptIds.length}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="home-researchers">
          <SectionHeading eyebrow="People" title="Featured researchers" href="/researchers" linkLabel="Researcher directory">
            <span id="home-researchers">The first profile listed under each research group.</span>
          </SectionHeading>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredResearchers.map((r) => (
              <li key={r.id}>
                <Link href={`/researchers/${r.slug}`} className="flex h-full flex-col rounded-lg border border-line bg-panel p-5 transition-colors hover:border-accent/60">
                  <span className="text-lg font-semibold text-ink">{r.name}</span>
                  <span className="mt-0.5 text-xs text-accent-2">{r.field}</span>
                  <span className="mt-3 flex-1 text-sm leading-relaxed text-muted">{r.contribution}</span>
                  <span className="mt-4">
                    <Badge>{r.group}</Badge>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="home-history">
          <SectionHeading eyebrow="History" title="Historical milestones" href="/history" linkLabel="Open the timeline">
            <span id="home-history">One entry per era — the first recorded. Eras are approximate periods, not dates of discovery.</span>
          </SectionHeading>
          <ol className="relative grid gap-4 border-l border-line pl-6 md:grid-cols-2 md:border-l-0 md:pl-0 lg:grid-cols-4">
            {milestones.map((h) => (
              <li key={h.id} className="relative">
                <span aria-hidden className="absolute -left-[1.85rem] top-1.5 size-2.5 rounded-full bg-accent md:hidden" />
                <Link href={`/history?record=${h.id}`} className="block h-full rounded-lg border border-line bg-panel p-4 transition-colors hover:border-accent/60">
                  <span className="font-mono text-sm text-accent">{h.era}</span>
                  <span className="mt-1.5 block text-sm font-semibold text-ink">{h.contribution}</span>
                  <span className="mt-1 block text-sm text-muted">{h.originatorName}</span>
                  <span className="mt-2 block font-mono text-[0.68rem] text-muted">{h.mapConcept}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="home-simulations">
          <SectionHeading eyebrow="Laboratory" title="Interactive simulations" href="/simulations" linkLabel="Simulation Laboratory">
            <span id="home-simulations">Run {simulations.length} classic models in the browser and change their parameters to see how collective behaviour depends on simple rules.</span>
          </SectionHeading>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {simulations.slice(0, 5).map((s) => (
              <li key={s.slug}>
                <Link href={`/simulations/${s.slug}`} className="flex h-full flex-col rounded-lg border border-line bg-panel p-4 transition-colors hover:border-accent/60">
                  <FlaskConical aria-hidden className="size-5 text-accent-2" />
                  <span className="mt-3 text-[0.95rem] font-semibold leading-snug text-ink">{s.title}</span>
                  <span className="mt-2 text-sm leading-relaxed text-muted">{s.summary}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {previewConcept ? (
          <section aria-labelledby="home-graph" className="grid items-center gap-8 rounded-xl border border-line bg-panel/60 p-6 sm:p-8 lg:grid-cols-2">
            <div>
              <p className="eyebrow mb-1.5">Knowledge graph</p>
              <h2 id="home-graph" className="text-2xl font-semibold text-ink sm:text-[1.7rem]">
                Follow the connections
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
                Concepts, domains, researchers and historical contributions are linked in a graph built only from workbook and supplement rows. Every link records where it came from and whether
                it is stated by the workbook, stated by the supplement, or inferred from an exact name match. The picture shows the neighbourhood of <strong className="text-ink">{previewConcept.name}</strong>.
              </p>
              <Button asChild variant="secondary" className="mt-6">
                <Link href={`/graph?focus=${previewConcept.id}`}>
                  <Network aria-hidden /> Open this neighbourhood
                </Link>
              </Button>
            </div>
            <GraphPreview center={{ id: previewConcept.id, label: previewConcept.name, href: `/concepts/${previewConcept.slug}`, type: "concept" }} neighbors={previewNeighbors} />
          </section>
        ) : null}

        <section aria-labelledby="home-about" className="grid gap-8 [&>*]:min-w-0 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <p className="eyebrow mb-1.5">About complexity science</p>
            <h2 id="home-about" className="text-2xl font-semibold text-ink sm:text-[1.7rem]">
              The study of systems whose behaviour arises from interaction
            </h2>
            <div className="prose-atlas mt-4 space-y-4">
              <p>
                Complex systems science asks how large numbers of interacting parts — cells, neurons, people, firms, machines — produce collective behaviour that none of the parts shows
                alone. It draws on mathematics, physics, biology, computer science and the social sciences, and its vocabulary of emergence, feedback, adaptation and networks is shared
                across them.
              </p>
              <p>
                The atlas is a map of that vocabulary. It records which concepts belong to which domains, who the source material credits, and how the pieces connect — and it states plainly
                where its source is silent.
              </p>
            </div>
            <Link href="/about" className="mt-5 inline-flex items-center gap-1.5 text-sm text-accent hover:underline">
              How the atlas is built <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
          <ul className="grid gap-3">
            {[
              { href: "/learning", icon: BookOpen, title: "Learning paths", text: "Suggested reading orders from beginner to advanced." },
              { href: "/originators", icon: Quote, title: "Originator explorer", text: "Who the source credits for each concept." },
              { href: "/resources", icon: Layers, title: "Research resources", text: "Institutions, archives, tools and datasets." },
            ].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="flex gap-4 rounded-lg border border-line bg-panel p-4 transition-colors hover:border-accent/60">
                  <item.icon aria-hidden className="mt-0.5 size-5 shrink-0 text-accent-2" />
                  <span>
                    <span className="block text-sm font-semibold text-ink">{item.title}</span>
                    <span className="block text-sm text-muted">{item.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

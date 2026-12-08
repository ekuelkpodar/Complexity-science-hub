import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Network, TriangleAlert } from "lucide-react";
import { HistoryCard } from "@/components/history/history-card";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/card";
import { ProvenanceList, ReferenceLink, SourceBadge } from "@/components/ui/provenance";
import { conceptById, getResearcher, historyById, originatorById, pick, researcherById, researchers } from "@/lib/data";
import { toHistoryCard } from "@/lib/data/cards";
import { LINK_METHOD_LABEL } from "@/lib/labels";
import { JsonLdScript, pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return researchers.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = getResearcher((await params).slug);
  if (!r) return {};
  const description =
    r.kind === "profile"
      ? `${r.name} — ${[r.field, r.contribution].filter(Boolean).join(". ")}.`
      : `${r.name} — named on the complexity science map for ${pick(historyById, r.historicalContributionIds).map((h) => h.contribution).filter(Boolean).slice(0, 3).join("; ")}.`;
  return pageMetadata({ title: r.name, description: description.slice(0, 300), path: `/researchers/${r.slug}` });
}

export default async function ResearcherPage({ params }: { params: Promise<{ slug: string }> }) {
  const r = getResearcher((await params).slug);
  if (!r) notFound();

  const historyRecords = pick(historyById, r.historicalContributionIds);
  const mentions = pick(originatorById, r.originatorRecordIds);
  const lookalikes = pick(researcherById, r.possibleSameAs);
  const jsonLd = r.isGroupLabel
    ? null
    : {
        "@context": "https://schema.org",
        "@type": "Person",
        name: r.name,
        url: `${site.url}${site.basePath}/researchers/${r.slug}/`,
        ...(r.field ? { knowsAbout: r.field } : {}),
      };

  return (
    <PageShell>
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JsonLdScript(jsonLd) }} /> : null}
      <PageHeader
        eyebrow={r.kind === "profile" ? "Researcher profile" : "Figure named on the source map"}
        title={r.name}
        crumbs={[{ label: "Researchers", href: "/researchers" }, { label: r.name }]}
      >
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {r.field ? <Badge variant="teal">{r.field}</Badge> : null}
          {r.group ? (
            <Link href={`/researchers?group=${encodeURIComponent(r.group)}`} className="rounded border border-line px-1.5 py-0.5 font-mono text-[0.68rem] text-muted hover:text-ink">
              {r.group}
            </Link>
          ) : null}
          <SourceBadge source={r.profileSource} label={r.source === "supplement" ? "Supplement" : "Supplement profile"} />
          {r.isGroupLabel ? <Badge variant="warn">Several people in one workbook cell</Badge> : null}
          <Link href={`/graph?focus=${r.id}`} className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline">
            <Network aria-hidden className="size-3.5" /> View in knowledge graph
          </Link>
        </div>
      </PageHeader>

      <div className="grid gap-10 [&>*]:min-w-0 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-10">
          {lookalikes.length > 0 ? (
            <div className="flex gap-3 rounded-lg border border-warn/40 bg-warn/5 p-4 text-sm text-muted">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" />
              <p>
                The atlas also contains{" "}
                {lookalikes.map((o, i) => (
                  <span key={o.id}>
                    {i > 0 ? ", " : ""}
                    <Link href={`/researchers/${o.slug}`} className="text-accent underline underline-offset-2">
                      {o.name}
                    </Link>
                  </span>
                ))}
                . The names are similar but not identical, so the records are kept separate and not assumed to be the same person.
              </p>
            </div>
          ) : null}

          <Section id="contribution" title="Key scientific contribution">
            {r.contribution ? (
              <>
                <p className="text-[1.05rem] leading-relaxed text-ink">{r.contribution}</p>
                {r.profileSource === "supplement" ? (
                  <p className="mt-3 text-sm text-muted">
                    {r.source === "supplement"
                      ? "This person is not in the source workbook. The field, group and contribution above come from the editorial supplement and have not been independently verified."
                      : "The workbook names this person only on its map. The field, group and contribution above come from the editorial supplement and have not been independently verified."}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-muted">
                {r.name} has no row in the People sheet, so no discipline, group or key contribution is recorded. The Map Originators rows below are the only source for this page.
              </p>
            )}
            {r.isGroupLabel ? (
              <p className="mt-3 text-sm text-muted">The workbook names these people together in a single cell. The label is kept as written rather than split into individuals.</p>
            ) : null}
          </Section>

          <Section id="concepts" title="Associated concepts" description="Concepts the source data connects to this person, with the basis for each link.">
            {r.conceptLinks.length === 0 ? (
              <p className="text-sm text-muted">No documented association links this person to a concept in the atlas.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {pick(conceptById, r.conceptIds).map((c) => {
                  const links = r.conceptLinks.filter((l) => l.conceptId === c.id);
                  return (
                    <li key={c.id} className="rounded-lg border border-line bg-panel p-4">
                      <Link href={`/concepts/${c.slug}`} className="font-semibold text-ink hover:text-accent hover:underline">
                        {c.name}
                      </Link>
                      <ul className="mt-2 space-y-1.5">
                        {links.map((l) => (
                          <li key={l.method} className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                            <Badge variant={l.status === "direct" ? "accent" : l.status === "supplement" ? "teal" : "warn"}>
                              {l.status === "direct" ? "Direct" : l.status === "supplement" ? "Supplement" : "Inferred"}
                            </Badge>
                            {LINK_METHOD_LABEL[l.method]}
                          </li>
                        ))}
                      </ul>
                      <ProvenanceList items={links.flatMap((l) => l.provenance)} className="mt-2" />
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          <Section id="history" title="Historical contributions" description="Workbook Map Originators rows and supplement history rows naming this person. Workbook era labels are approximate periods of the map placement; supplement eras are approximate decades of the cited work. Neither is a date of birth.">
            {historyRecords.length === 0 ? (
              <p className="text-sm text-muted">This person is not named in a historical contribution row.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {historyRecords.map((h) => (
                  <HistoryCard key={h.id} record={toHistoryCard(h)} />
                ))}
              </div>
            )}
          </Section>

          {mentions.length > 0 ? (
            <Section id="mentions" title="Mentions in originator notes" description="Originator records whose text contains this exact name.">
              <ul className="space-y-3">
                {mentions.map((o) => (
                  <li key={o.id} className="rounded-lg border border-line bg-panel p-4 text-sm">
                    <Link href={`/originators?record=${o.id}`} className="font-semibold text-ink hover:text-accent hover:underline">
                      {o.conceptName}
                    </Link>
                    <p className="mt-1 leading-relaxed text-muted">{o.text}</p>
                    <ProvenanceList items={o.provenance} className="mt-2" />
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-lg border border-line bg-panel p-4">
            <h2 className="eyebrow mb-3">Wikipedia reference</h2>
            <div className="space-y-4">
              {r.references.map((ref) => (
                <ReferenceLink key={ref.url} reference={ref} />
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">Each person has a Wikipedia search link rather than a specific article, so the destination is not guaranteed to be about this individual.</p>
          </div>
          <div className="rounded-lg border border-line bg-panel p-4">
            <h2 className="eyebrow mb-3">Source provenance</h2>
            <ProvenanceList items={r.provenance} />
          </div>
        </aside>
      </div>
    </PageShell>
  );
}

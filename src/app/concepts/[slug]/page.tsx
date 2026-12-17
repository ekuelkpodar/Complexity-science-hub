import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink, Network, TriangleAlert } from "lucide-react";
import { CanonicalDiagram } from "@/components/concepts/canonical-diagrams";
import { ConceptMap, type MapNode } from "@/components/concepts/concept-map";
import { HistoryCard } from "@/components/history/history-card";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { AwaitingContent, Section } from "@/components/ui/card";
import { PillLinks, SimulationLinks } from "@/components/ui/entity-links";
import { ProvenanceList, ReferenceLink, SourceBadge, formatProvenance } from "@/components/ui/provenance";
import {
  concepts,
  conceptsSharingResearchers,
  contentForConcept,
  personLink,
  domainById,
  domainNeighbors,
  getConcept,
  historyById,
  metadata as dataset,
  originatorById,
  pick,
  researcherById,
} from "@/lib/data";
import { toHistoryCard } from "@/lib/data/cards";
import { simulationsForConcept } from "@/lib/data/editorial";
import { LINK_METHOD_LABEL } from "@/lib/labels";
import { JsonLdScript, pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";
import { leadExcerpt, plural, safeExternalUrl, wikipediaSearchUrl } from "@/lib/utils";

export const dynamicParams = false;

export function generateStaticParams() {
  return concepts.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const concept = getConcept((await params).slug);
  if (!concept) return {};
  const domainNames = pick(domainById, concept.domainIds).map((d) => d.name);
  const note = pick(originatorById, concept.originatorRecordIds)[0]?.text;
  return pageMetadata({
    title: concept.name,
    description: `${concept.name} — a complex systems concept in ${domainNames.join(", ")}.${note ? ` Originator note: ${note}` : ""}`.slice(0, 300),
    path: `/concepts/${concept.slug}`,
  });
}

export default async function ConceptPage({ params }: { params: Promise<{ slug: string }> }) {
  const concept = getConcept((await params).slug);
  if (!concept) notFound();

  const conceptDomains = pick(domainById, concept.domainIds);
  const originatorRecords = pick(originatorById, concept.originatorRecordIds);
  const historyRecords = pick(historyById, concept.historicalContributionIds);
  const sharing = conceptsSharingResearchers(concept);
  const sims = simulationsForConcept(concept);
  const primaryDomain = conceptDomains[0];
  const unresolved = concept.references.some((r) => r.status === "missing" || r.status === "disambiguation");
  const content = contentForConcept(concept.id);
  const wiki = content?.wikipedia ?? null;
  const cited = content?.source ?? null;
  const excerpt = wiki ? leadExcerpt(wiki.extract) : [];
  const articleHref = wiki ? safeExternalUrl(wiki.url) : null;
  const citedHref = cited ? safeExternalUrl(cited.url) : null;
  const citedLabel = cited ? (cited.kind === "sep" ? "Stanford Encyclopedia of Philosophy entry" : "originating work") : null;

  // Concept map, built only from data recorded for this concept.
  const linkedResearchers = pick(researcherById, concept.researcherIds);
  const mapPeople: MapNode[] = [];
  for (const name of content?.people ?? []) {
    const r = personLink(name)?.researcherId;
    const researcher = r ? researcherById.get(r) : undefined;
    mapPeople.push({ label: name, href: researcher ? `/researchers/${researcher.slug}` : null });
  }
  for (const r of linkedResearchers) {
    if (!mapPeople.some((p) => p.label === r.name)) mapPeople.push({ label: r.name, href: `/researchers/${r.slug}` });
  }
  const mapRelated: MapNode[] = sharing.length
    ? sharing.slice(0, 6).map((x) => ({ label: x.concept.name, href: `/concepts/${x.concept.slug}`, note: "shares a researcher" }))
    : conceptDomains
        .flatMap((d) => Object.values(domainNeighbors(concept, d)))
        .filter((c): c is NonNullable<typeof c> => c !== undefined)
        .filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i)
        .map((c) => ({ label: c.name, href: `/concepts/${c.slug}`, note: "adjacent in domain" }));
  const mapEras: MapNode[] = [...new Set(historyRecords.map((h) => h.era).filter((e): e is string => Boolean(e)))]
    .slice(0, 3)
    .map((e) => ({ label: e, href: null }));
  const mapDomains: MapNode[] = conceptDomains.map((d) => ({ label: d.name, href: `/domains/${d.slug}` }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: concept.name,
    url: `${site.url}${site.basePath}/concepts/${concept.slug}/`,
    inDefinedTermSet: { "@type": "DefinedTermSet", name: `${site.name} Concept Atlas`, url: `${site.url}${site.basePath}/concepts/` },
  };

  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JsonLdScript(jsonLd) }} />
      <PageHeader eyebrow="Concept" title={concept.name} crumbs={[{ label: "Concept Atlas", href: "/concepts" }, { label: concept.name }]}>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Scientific domains">
          {conceptDomains.map((d) => (
            <li key={d.id}>
              <Link href={`/domains/${d.slug}`} className="inline-flex rounded border border-accent-2/40 px-2 py-1 font-mono text-xs text-accent-2 hover:bg-accent-2/10">
                {d.order}. {d.name}
              </Link>
            </li>
          ))}
        </ul>
        {concept.source === "supplement" ? (
          <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
            <SourceBadge source={concept.source} />
            This concept is not in the source workbook. It was added from the editorial supplement, and its attribution note has not been independently verified.
          </p>
        ) : null}
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 font-mono text-xs text-muted">
          <div>
            <dt className="inline">Source entries </dt>
            <dd className="inline text-ink">{concept.sourceEntries.length}</dd>
          </div>
          <div>
            <dt className="inline">Linked researchers </dt>
            <dd className="inline text-ink">{concept.researcherIds.length}</dd>
          </div>
          <div>
            <dt className="inline">Historical contributions </dt>
            <dd className="inline text-ink">{historyRecords.length}</dd>
          </div>
          <div>
            <Link href={`/graph?focus=${concept.id}`} className="inline-flex items-center gap-1 text-accent hover:underline">
              <Network aria-hidden className="size-3.5" /> View in knowledge graph
            </Link>
          </div>
        </dl>
      </PageHeader>

      <div className="grid gap-10 [&>*]:min-w-0 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-10">
          <Section id="definition" title="Definition and scientific explanation">
            {content ? (
              <div className="space-y-6">
                <div data-testid="editorial-summary">
                  <p className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge variant="warn">Editorial summary · unverified</Badge>
                    <span className="text-xs text-muted">
                      {cited
                        ? `Written for this site by paraphrasing the published abstract or description of the ${citedLabel} cited below; check it against the source itself.`
                        : "Written for this site from the Wikipedia article cited below; check it against the article and primary sources."}
                    </span>
                  </p>
                  <p className="max-w-prose text-[1.02rem] leading-relaxed text-ink">{content.summary}</p>
                </div>
                {content.diagram ? <CanonicalDiagram kind={content.diagram} /> : null}
                {wiki ? (
                  <figure className="rounded-lg border border-line bg-panel p-4" data-testid="wikipedia-excerpt">
                    <figcaption className="eyebrow mb-2">From Wikipedia — “{wiki.title}”</figcaption>
                    <blockquote className="space-y-3 border-l-2 border-accent-2/50 pl-4 text-[0.95rem] leading-relaxed text-muted">
                      {excerpt.map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </blockquote>
                    <p className="mt-3 text-xs leading-relaxed text-muted">
                      Excerpt from the lead of{" "}
                      {articleHref ? (
                        <a href={articleHref} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">
                          “{wiki.title}”<span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        `“${wiki.title}”`
                      )}{" "}
                      on Wikipedia{wiki.revisionId ? `, revision ${wiki.revisionId}` : ""}, retrieved {wiki.fetched}, by Wikipedia contributors. Text available under{" "}
                      <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">
                        CC BY-SA 4.0<span className="sr-only"> (opens in a new tab)</span>
                      </a>
                      .
                    </p>
                  </figure>
                ) : null}
                {cited ? (
                  <figure className="rounded-lg border border-line bg-panel p-4" data-testid="source-citation">
                    <figcaption className="eyebrow mb-2">Source · {cited.kind === "sep" ? "Stanford Encyclopedia of Philosophy" : "Originating work"}</figcaption>
                    <p className="text-[0.95rem] leading-relaxed text-ink">
                      {cited.authors.length > 0 ? `${cited.authors.join(", ")}${cited.year ? ` (${cited.year})` : ""}. ` : cited.year ? `(${cited.year}). ` : ""}
                      {citedHref ? (
                        <a href={citedHref} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">
                          {cited.title}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        cited.title
                      )}
                      {cited.venue ? <>. <i>{cited.venue}</i></> : null}
                      {cited.publisher && cited.publisher !== cited.venue ? `. ${cited.publisher}` : ""}.
                    </p>
                    <p className="mt-3 text-xs leading-relaxed text-muted">
                      {cited.kind === "sep" ? `Entry ${cited.revised ? `revised ${cited.revised}` : "as published"}` : `Citation metadata from ${cited.id.startsWith("arxiv:") ? "arXiv" : "Crossref"}`}, retrieved {cited.fetched}. The source&apos;s text is
                      not reproduced here; the summary above paraphrases it and may simplify it.
                    </p>
                  </figure>
                ) : null}
              </div>
            ) : (
            <AwaitingContent>
              The {concept.source === "supplement" ? "supplement" : "source workbook"} records this concept&apos;s name, domain placement, attribution notes and a reference link, but no definition or explanation. None is shown here rather
              than generating one.
            </AwaitingContent>
            )}
          </Section>

          <Section id="concept-map" title="Concept map" description="How this concept connects to people, domains, eras and other concepts in the atlas.">
            <ConceptMap concept={concept.name} people={mapPeople} domains={mapDomains} related={mapRelated} eras={mapEras} />
          </Section>

          <Section
            id="origin"
            title="Historical origin"
            description={
              concept.source === "supplement"
                ? "Attribution note from the editorial supplement. Discoveries usually have several contributors; the note is a compact pointer to commonly cited originators and has not been independently verified."
                : "Attribution notes as recorded in the workbook's Concept Originators sheet, which describes them as general knowledge rather than content from the source map. Discoveries usually have several contributors; the notes are reproduced without correction or independent verification."
            }
          >
            {originatorRecords.length === 0 && content?.originatorNote ? (
              <div className="rounded-lg border border-line bg-panel p-4" data-testid="editorial-originator-note">
                <p className="mb-2">
                  <Badge variant="warn">Editorial note · unverified</Badge>
                </p>
                <p className="text-[0.95rem] leading-relaxed text-ink">{content.originatorNote}</p>
                <ProvenanceList items={[content.provenance]} className="mt-3" />
              </div>
            ) : originatorRecords.length === 0 ? (
              <AwaitingContent>No originator note is recorded for this concept.</AwaitingContent>
            ) : (
              originatorRecords.map((record) => (
                <div key={record.id} className="rounded-lg border border-line bg-panel p-4">
                  <ul className="space-y-2">
                    {record.attributions.map((a) => (
                      <li key={a} className="flex gap-2.5 text-[0.95rem] leading-relaxed text-ink">
                        <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
                        {a}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <ProvenanceList items={record.provenance} />
                    <Link href={`/originators?record=${record.id}`} className="text-xs text-accent hover:underline">
                      Open in originator explorer
                    </Link>
                  </div>
                </div>
              ))
            )}
          </Section>

          {content && content.people.length > 0 ? (
            <Section
              id="originators"
              title="Originators and reference articles"
              description="People this site credits with originating or shaping the concept, each with a Wikipedia biography checked to resolve to that person. Editorial selection, grounded in the articles; not from the source workbook."
            >
              <ul className="grid gap-3 sm:grid-cols-2" data-testid="originator-people">
                {content.people.map((name) => {
                  const link = personLink(name);
                  const researcher = link?.researcherId ? researcherById.get(link.researcherId) : undefined;
                  const href = safeExternalUrl(link?.wikipedia?.url);
                  return (
                    <li key={name} className="rounded-lg border border-line bg-panel p-4">
                      {researcher ? (
                        <Link href={`/researchers/${researcher.slug}`} className="font-semibold text-ink hover:text-accent hover:underline">
                          {name}
                        </Link>
                      ) : (
                        <span className="font-semibold text-ink">{name}</span>
                      )}
                      {link?.wikipedia?.description ? <p className="text-xs text-muted">{link.wikipedia.description}</p> : null}
                      {href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-xs text-accent hover:underline">
                          <ExternalLink aria-hidden className="size-3" /> Wikipedia: {link?.wikipedia?.title}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Section>
          ) : null}

          <Section
            id="researchers"
            title="Key researchers"
            description="People linked to this concept. “Direct” links come from a workbook Map Originators row, “supplement” links from a supplement history row; “inferred” links mean the person's exact name appears in the originator note above."
          >
            {concept.researcherLinks.length === 0 ? (
              <p className="text-sm text-muted">No named people are linked to this concept.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {pick(researcherById, concept.researcherIds).map((r) => {
                  const links = concept.researcherLinks.filter((l) => l.researcherId === r.id);
                  return (
                    <li key={r.id} className="rounded-lg border border-line bg-panel p-4">
                      <Link href={`/researchers/${r.slug}`} className="font-semibold text-ink hover:text-accent hover:underline">
                        {r.name}
                      </Link>
                      {r.field ? <p className="text-xs text-muted">{r.field}</p> : null}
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

          <Section
            id="history"
            title="Historical contributions"
            description="Rows of the Map Originators sheet matched to this concept. Era labels are the approximate periods under which the topic is placed on the source map — not dates of birth, discovery or publication."
          >
            {historyRecords.length === 0 ? (
              <p className="text-sm text-muted">No Map Originators rows are matched to this concept.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {historyRecords.map((h) => (
                  <HistoryCard key={h.id} record={toHistoryCard(h)} />
                ))}
              </div>
            )}
          </Section>

          <Section id="related" title="Related concepts" description="Derived only from structure present in the data (shared linked people, shared domain); no semantic similarity is computed or assumed.">
            {sharing.length > 0 ? (
              <div className="mb-5">
                <h3 className="mb-2 font-sans text-sm font-semibold text-ink">Share a linked researcher</h3>
                <PillLinks
                  label="Concepts sharing a researcher"
                  items={sharing.map((s) => ({ href: `/concepts/${s.concept.slug}`, label: s.concept.name, note: s.shared.map((r) => r.name).slice(0, 2).join(", ") + (s.shared.length > 2 ? "…" : "") }))}
                />
              </div>
            ) : null}
            {conceptDomains.map((d) => {
              const { previous, next } = domainNeighbors(concept, d);
              return (
                <div key={d.id} className="mb-4">
                  <h3 className="mb-2 font-sans text-sm font-semibold text-ink">
                    Adjacent in <Link href={`/domains/${d.slug}`} className="text-accent-2 hover:underline">{d.name}</Link>{" "}
                    <span className="font-normal text-muted">(source order)</span>
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {previous ? (
                      <Link href={`/concepts/${previous.slug}`} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1.5 text-sm hover:border-accent/60 hover:text-accent">
                        <ArrowLeft aria-hidden className="size-3.5" /> {previous.name}
                      </Link>
                    ) : null}
                    {next ? (
                      <Link href={`/concepts/${next.slug}`} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1.5 text-sm hover:border-accent/60 hover:text-accent">
                        {next.name} <ArrowRight aria-hidden className="size-3.5" />
                      </Link>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </Section>

          {sims.length > 0 ? (
            <Section id="simulations" title="Relevant simulations" description="Editorial pairing of this concept with interactive models in the Simulation Laboratory.">
              <SimulationLinks items={sims} />
            </Section>
          ) : null}

          <Section id="sources" title="Source records" description={concept.source === "supplement" ? "The supplement row this page is built from." : `Every row of ${dataset.workbook} that this page is built from.`}>
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[640px] text-left text-sm">
                <caption className="sr-only">Source rows for {concept.name}</caption>
                <thead className="bg-panel font-mono text-[0.68rem] uppercase tracking-widest text-muted">
                  <tr>
                    <th scope="col" className="px-3 py-2">Source · row</th>
                    <th scope="col" className="px-3 py-2">Domain heading</th>
                    <th scope="col" className="px-3 py-2">Map-linked researchers</th>
                    <th scope="col" className="px-3 py-2">Originator notes</th>
                  </tr>
                </thead>
                <tbody>
                  {concept.sourceEntries.map((e) => (
                    <tr key={`${e.worksheet}-${e.row}`} className="border-t border-line align-top">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-ink">
                        {formatProvenance(e)}
                      </td>
                      <td className="px-3 py-2 text-muted">{domainById.get(e.domainId)?.sourceLabel}</td>
                      <td className="px-3 py-2 text-muted">{e.mapLinkedResearchers ?? "—"}</td>
                      <td className="px-3 py-2 text-muted">{e.originatorNotes ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {concept.sourceEntries.length > 1 ? (
              <p className="mt-2 text-xs text-muted">
                This concept name appears in {plural(concept.sourceEntries.length, "workbook row")}; the rows are grouped into this single page.
              </p>
            ) : null}
          </Section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-lg border border-line bg-panel p-4">
            <h2 className="eyebrow mb-3">Wikipedia reference</h2>
            {content?.linkCorrection && articleHref && wiki ? (
              <div className="mb-4 border-b border-line pb-4 text-sm" data-testid="link-correction">
                <a href={articleHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5 break-all font-semibold text-accent underline-offset-4 hover:underline">
                  <ExternalLink aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  {wiki.title}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <p className="mt-1 flex items-start gap-1 text-xs leading-relaxed text-warn">
                  <TriangleAlert aria-hidden className="mt-0.5 size-3 shrink-0" />
                  {content.linkCorrection.originalUrl
                    ? content.linkCorrection.originalStatus === "disambiguation"
                      ? "Corrected link: the recorded link below leads to a disambiguation page."
                      : content.linkCorrection.originalStatus === "missing"
                        ? "Corrected link: the recorded link below has no article."
                        : `Corrected link: the recorded link below resolves to a different article${content.linkCorrection.originalResolvedTitle ? ` (“${content.linkCorrection.originalResolvedTitle}”)` : ""}.`
                    : "Added link: no article link is recorded for this concept."}{" "}
                  The recorded link is kept unchanged.
                </p>
              </div>
            ) : null}
            <div className="space-y-4">
              {concept.references.map((ref) => (
                <ReferenceLink key={ref.url} reference={ref} />
              ))}
            </div>
            {!content && (unresolved || concept.references.length === 0) ? (
              <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-muted">
                {concept.references.length === 0 ? "No article link is recorded for this concept." : "The recorded link did not resolve to an article when checked. It is shown unchanged."} As an
                alternative, you can{" "}
                <a href={wikipediaSearchUrl(concept.name)} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">
                  search Wikipedia for “{concept.name}”
                </a>{" "}
                (link generated by this site, not from the source data).
              </p>
            ) : null}
          </div>
          <div className="rounded-lg border border-line bg-panel p-4">
            <h2 className="eyebrow mb-3">Not yet in the atlas</h2>
            <ul className="space-y-1.5 text-sm text-muted">
              {content ? null : <li>Definition and explanation</li>}
              <li>Mathematical formulation</li>
              <li>Real-world applications</li>
              <li>Peer-reviewed scientific references</li>
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-muted">These fields are not in the source data and are left empty until verified content is added.</p>
          </div>
          {primaryDomain ? (
            <Link href={`/concepts?domain=${primaryDomain.slug}`} className="block rounded-lg border border-line bg-panel p-4 text-sm text-muted hover:border-accent/60 hover:text-ink">
              Browse all concepts in <span className="text-accent-2">{primaryDomain.name}</span> →
            </Link>
          ) : null}
        </aside>
      </div>
    </PageShell>
  );
}

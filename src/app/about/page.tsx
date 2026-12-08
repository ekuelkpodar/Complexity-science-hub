import Link from "next/link";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { Section } from "@/components/ui/card";
import graph from "@data/graph.json";
import { concepts, metadata as dataset, stats } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "About",
  description: "How Complexity Atlas is built: its source workbook, data pipeline, provenance rules, known limitations and what it deliberately does not claim.",
  path: "/about",
});

export default function AboutPage() {
  const refs = concepts.flatMap((c) => c.references);
  const count = (status: string) => refs.filter((r) => r.status === status).length;
  const multi = concepts.filter((c) => c.sourceEntries.length > 1).length;
  const rows: [string, string, number][] = [
    ["Sheet1", "Domain headings and concept entries", stats.conceptEntries + stats.domains],
    ["Map Originators", "Historical contributions by research track and era", stats.historicalContributions],
    ["Concept Originators", "Attribution notes per concept", stats.originatorRecords],
    ["People", "Researcher profiles", stats.researcherProfiles],
  ];

  return (
    <PageShell>
      <PageHeader
        eyebrow="About"
        title="About Complexity Atlas"
        crumbs={[{ label: "About" }]}
        description="An interactive reference for complex systems science: an encyclopedia of concepts, a directory of people, a historical archive, a knowledge graph and a small laboratory of simulations."
      />
      <div className="grid gap-12 [&>*]:min-w-0 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-12">
          <Section id="source" title="Where the content comes from">
            <div className="prose-atlas space-y-4">
              <p>
                Every concept, domain, person, historical contribution and attribution note in the atlas comes from a single spreadsheet, <strong>{dataset.workbook}</strong>. A reproducible
                pipeline converts its four worksheets into validated JSON; the site is generated from that JSON and nothing else.
              </p>
            </div>
            <div className="mt-5 overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Worksheets imported</caption>
                <thead className="bg-panel font-mono text-[0.68rem] uppercase tracking-widest text-muted">
                  <tr>
                    <th scope="col" className="px-3 py-2">Worksheet</th>
                    <th scope="col" className="px-3 py-2">Contents</th>
                    <th scope="col" className="px-3 py-2 text-right">Rows imported</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([sheet, contents, n]) => (
                    <tr key={sheet} className="border-t border-line">
                      <th scope="row" className="px-3 py-2 font-mono text-xs font-normal text-ink">{sheet}</th>
                      <td className="px-3 py-2 text-muted">{contents}</td>
                      <td className="px-3 py-2 text-right font-mono text-xs text-ink">{n}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="principles" title="Editorial principles">
            <ul className="space-y-4 text-[0.95rem] leading-relaxed text-muted">
              <li><strong className="text-ink">Nothing is invented.</strong> The workbook has no definitions, equations, applications or literature citations for its concepts, so concept pages do not show any. Empty fields are labelled as awaiting verified content.</li>
              <li><strong className="text-ink">Nothing is silently corrected.</strong> Attribution notes, era labels and links are reproduced as recorded, including ones that may be debatable or wrong.</li>
              <li><strong className="text-ink">Everything is traceable.</strong> Each record shows the worksheet and row it came from. Graph links additionally record how they were matched and whether they are direct or inferred.</li>
              <li><strong className="text-ink">People are matched conservatively.</strong> Records in different sheets are treated as the same person only when the names are identical. Similar names — “Charles Bennett” and “Charles H. Bennett”, for instance — stay separate, with a note on each page.</li>
              <li><strong className="text-ink">Eras are not dates.</strong> The era on a historical contribution is the approximate period under which the topic sits on the source map, not a birth, discovery or publication date.</li>
            </ul>
          </Section>

          <Section id="limitations" title="Known limitations of the source">
            <ul className="space-y-3 text-[0.95rem] leading-relaxed text-muted">
              <li>
                <strong className="text-ink">Wikipedia links.</strong> Many concept links in the workbook were generated by a spreadsheet formula from the concept name.{" "}
                {dataset.urlCheckApplied ? (
                  <>
                    When checked against Wikipedia, {count("ok")} of {refs.length} pointed at an article, {count("redirect")} redirected to one, {count("disambiguation")} led to a disambiguation
                    page and {count("missing")} had no article at that address. Each concept page states the status of its link and offers a search link instead where needed.
                  </>
                ) : (
                  <>They have not been checked against Wikipedia in this build.</>
                )}
              </li>
              <li><strong className="text-ink">Links for people</strong> are Wikipedia search links, not specific articles.</li>
              <li><strong className="text-ink">Repeated concepts.</strong> {multi} concept names appear under more than one domain. Each has one page listing all of its source rows.</li>
              <li><strong className="text-ink">Unlinked history.</strong> {dataset.counts.historyRowsWithoutMatchingConcept} of the {stats.historicalContributions} map rows name no matching atlas concept; they are kept and shown without a concept link.</li>
              <li><strong className="text-ink">Two groups of people.</strong> Only {stats.researcherProfiles} people have profiles. The other {stats.mapOnlyFigures} are named on the map without a discipline, group or summary.</li>
            </ul>
          </Section>

          <Section id="editorial" title="What the site adds">
            <div className="prose-atlas space-y-4">
              <p>
                Three things are written for the site rather than taken from the workbook, and are labelled as such: the <Link href="/learning">learning paths</Link> (suggested reading orders
                over existing concepts), the <Link href="/simulations">simulations</Link> (standard textbook models with their assumptions stated) and the{" "}
                <Link href="/resources">research resources</Link> (outbound links). The decorative network on the homepage is random and illustrative.
              </p>
              <p>The site runs without accounts, tracking, paid services or calls to external APIs. Search, the knowledge graph and the simulations all run in your browser.</p>
            </div>
          </Section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-lg border border-line bg-panel p-4">
            <h2 className="eyebrow mb-3">Dataset</h2>
            <dl className="space-y-2 text-sm">
              {[
                ["Distinct concepts", stats.distinctConcepts],
                ["Concept entries", stats.conceptEntries],
                ["Scientific domains", stats.domains],
                ["Researcher profiles", stats.researcherProfiles],
                ["Map-only figures", stats.mapOnlyFigures],
                ["Historical contributions", stats.historicalContributions],
                ["Originator records", stats.originatorRecords],
                ["Research tracks", stats.tracks],
                ["Graph nodes", graph.stats.nodes],
                ["Graph links", graph.stats.edges],
                ["…of which inferred", graph.stats.edgesByVerification.inferred],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-mono text-ink">{Number(value).toLocaleString("en-US")}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 break-all border-t border-line pt-3 font-mono text-[0.62rem] leading-relaxed text-muted">workbook sha256 {dataset.workbookSha256}</p>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}

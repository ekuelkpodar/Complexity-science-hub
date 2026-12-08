import { Suspense } from "react";
import graph from "@data/graph.json";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { GraphExplorer } from "@/components/graph/graph-explorer";
import { EDGE_TYPE_LABELS, EDGE_TYPE_ORDER, NODE_COLORS, NODE_TYPE_LABELS, NODE_TYPE_ORDER } from "@/lib/graph";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Knowledge Graph",
  description:
    "Explore the source-backed knowledge graph of complex systems science: concepts, scientific domains, researchers, historical contributions and references, with provenance on every link.",
  path: "/graph",
});

export default function GraphPage() {
  const nodesByType = graph.stats.nodesByType as Record<string, number>;
  const edgesByType = graph.stats.edgesByType as Record<string, number>;
  const byVerification = graph.stats.edgesByVerification as Record<string, number>;
  const number = (n: number | undefined) => (n ?? 0).toLocaleString("en-US");

  return (
    <PageShell wide>
      <PageHeader
        eyebrow="Scientific intelligence"
        title="Knowledge Graph"
        crumbs={[{ label: "Knowledge Graph" }]}
        description={
          <>
            <p>
              {number(graph.stats.nodes)} nodes and {number(graph.stats.edges)} links, each derived from a row of the source workbook or of the editorial supplement. No link is computed from
              similarity: a link exists only because a recorded row states it.
            </p>
            <p className="mt-2">
              {number(byVerification["direct-workbook"])} links are <strong className="text-ink">direct</strong> (a worksheet column or heading makes the connection).{" "}
              {number(byVerification["supplement"])} come from the <strong className="text-ink">supplement</strong> (a row of data/supplement states the connection).{" "}
              {number(byVerification["inferred"])} are <strong className="text-ink">inferred</strong>: a person&apos;s exact name appears inside an originator note, so the person is linked
              to that concept. Inferred links are drawn dashed and can be switched off. The explorer opens on a local neighbourhood; expand nodes to go further.
            </p>
          </>
        }
      />

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-line bg-panel p-4">
          <h2 className="eyebrow mb-3">Nodes by type</h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            {NODE_TYPE_ORDER.map((type) => (
              <li key={type} className="flex items-center gap-2 text-muted">
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: NODE_COLORS[type] }} />
                <span className="flex-1">{NODE_TYPE_LABELS[type]}</span>
                <span className="font-mono text-ink">{number(nodesByType[type])}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-line bg-panel p-4">
          <h2 className="eyebrow mb-3">Links by relationship</h2>
          <ul className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
            {EDGE_TYPE_ORDER.map((type) => (
              <li key={type} className="flex items-center gap-2 text-muted">
                <span className="flex-1">{EDGE_TYPE_LABELS[type]}</span>
                <span className="font-mono text-ink">{number(edgesByType[type])}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Suspense fallback={<p className="rounded-lg border border-line bg-panel p-6 text-sm text-muted">Loading graph explorer…</p>}>
        <GraphExplorer />
      </Suspense>
    </PageShell>
  );
}

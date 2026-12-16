import Link from "next/link";
import { ArrowRight, Clock, FlaskConical } from "lucide-react";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/card";
import { pageMetadata } from "@/lib/seo";
import { plannedSimulations, simulations } from "@/lib/simulations/registry";

export const metadata = pageMetadata({
  title: "Simulation Laboratory",
  description: `${simulations.length} interactive simulations of complex systems that run in your browser, from cellular automata and chaos to networks, criticality, evolution and agent-based markets.`,
  path: "/simulations",
});

export default function SimulationsPage() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Laboratory"
        title="Simulation Laboratory"
        crumbs={[{ label: "Simulation Laboratory" }]}
        description="Complex systems are easier to understand by experiment. Each model here runs entirely in your browser and comes with its equations, assumptions, parameters and limitations."
      />
      <Section id="available" title={`Available simulations (${simulations.length})`}>
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {simulations.map((s) => (
            <li key={s.slug}>
              <Link href={`/simulations/${s.slug}`} className="group flex h-full flex-col rounded-lg border border-line bg-panel p-5 transition-colors hover:border-accent/60" data-testid="simulation-link">
                <FlaskConical aria-hidden className="size-5 text-accent-2" />
                <h3 className="mt-3 text-lg font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{s.summary}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm text-accent">
                  Open simulation <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      {plannedSimulations.length > 0 ? (
        <Section id="planned" title={`Planned (${plannedSimulations.length})`} description="Registered for future implementation. These are not available yet and have no pages." className="mt-12">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {plannedSimulations.map((s) => (
              <li key={s.title} className="rounded-lg border border-dashed border-line p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-sans text-sm font-semibold text-ink">{s.title}</h3>
                  <Badge>
                    <Clock aria-hidden className="size-3" /> Planned
                  </Badge>
                </div>
                <p className="mt-1.5 text-sm text-muted">{s.summary}</p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </PageShell>
  );
}

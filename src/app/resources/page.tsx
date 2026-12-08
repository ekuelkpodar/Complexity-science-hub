import { ExternalLink } from "lucide-react";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { Section } from "@/components/ui/card";
import { resourceCategories, RESOURCES_CHECKED_ON } from "@/lib/data/resources";
import { pageMetadata } from "@/lib/seo";
import { safeExternalUrl } from "@/lib/utils";

export const metadata = pageMetadata({
  title: "Research Resources",
  description: "Curated links to complexity science institutions, publication indexes, courses, mathematical tools, simulation platforms and open datasets.",
  path: "/resources",
});

export default function ResourcesPage() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Directory"
        title="Research Resources"
        crumbs={[{ label: "Research Resources" }]}
        description={
          <>
            Institutions, archives, tools and datasets for going further. These are outbound links only: the atlas does not query or integrate with any of these services. Each address
            responded successfully when checked on {RESOURCES_CHECKED_ON}.
          </>
        }
      />
      <nav aria-label="Resource categories" className="mb-10 flex flex-wrap gap-2">
        {resourceCategories.map((c) => (
          <a key={c.id} href={`#${c.id}`} className="rounded-md border border-line bg-panel px-3 py-1.5 text-sm text-muted hover:border-accent/60 hover:text-ink">
            {c.title}
          </a>
        ))}
      </nav>
      <div className="space-y-12">
        {resourceCategories.map((category) => (
          <Section key={category.id} id={category.id} title={category.title} description={category.description}>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {category.resources.map((r) => {
                const href = safeExternalUrl(r.url);
                if (!href) return null;
                return (
                  <li key={r.url}>
                    <a href={href} target="_blank" rel="noopener noreferrer" className="group flex h-full flex-col rounded-lg border border-line bg-panel p-4 transition-colors hover:border-accent/60" data-testid="resource-link">
                      <span className="flex items-start justify-between gap-2 text-[0.95rem] font-semibold text-ink">
                        {r.name}
                        <ExternalLink aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted group-hover:text-accent" />
                      </span>
                      <span className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{r.description}</span>
                      <span className="mt-3 truncate font-mono text-[0.68rem] text-accent-2">{new URL(href).hostname.replace(/^www\./, "")}</span>
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </Section>
        ))}
      </div>
    </PageShell>
  );
}

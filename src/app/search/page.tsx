import { Suspense } from "react";
import { PageHeader, PageShell } from "@/components/layout/page-header";
import { SearchPage } from "@/components/search/search-page";
import { pageMetadata } from "@/lib/seo";

export const metadata = {
  ...pageMetadata({ title: "Search", description: "Search concepts, domains, researchers, historical contributions, originator records, simulations and learning paths.", path: "/search" }),
  robots: { index: false, follow: true },
};

export default function Search() {
  return (
    <PageShell>
      <PageHeader eyebrow="Global search" title="Search" crumbs={[{ label: "Search" }]} description="Fuzzy, case-insensitive search across the whole atlas. It runs in your browser; nothing you type leaves this page." />
      <Suspense fallback={<p className="text-sm text-muted">Loading search…</p>}>
        <SearchPage />
      </Suspense>
    </PageShell>
  );
}

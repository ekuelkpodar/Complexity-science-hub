import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/layout/page-header";

export default function NotFound() {
  return (
    <PageShell>
      <div className="mx-auto max-w-xl py-20 text-center">
        <p className="eyebrow">404</p>
        <h1 className="mt-2 text-3xl font-semibold">This page is not in the atlas</h1>
        <p className="mt-3 text-muted">The address may be mistyped, or the record may not exist in the source workbook.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild variant="primary">
            <Link href="/concepts">Browse concepts</Link>
          </Button>
          <Button asChild>
            <Link href="/search">Search</Link>
          </Button>
        </div>
      </div>
    </PageShell>
  );
}

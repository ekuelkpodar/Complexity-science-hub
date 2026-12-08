import Link from "next/link";
import { FlaskConical } from "lucide-react";

/** Wrapping list of pill links, used for concepts, researchers and domains. */
export function PillLinks({ items, label, empty }: { items: { href: string; label: string; note?: string }[]; label: string; empty?: string }) {
  if (items.length === 0) return empty ? <p className="text-sm text-muted">{empty}</p> : null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label={label}>
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1.5 text-sm text-ink transition-colors hover:border-accent/60 hover:text-accent"
          >
            {item.label}
            {item.note ? <span className="font-mono text-[0.65rem] text-muted">{item.note}</span> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function SimulationLinks({ items }: { items: { slug: string; title: string; summary: string }[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((s) => (
        <li key={s.slug}>
          <Link href={`/simulations/${s.slug}`} className="flex h-full gap-3 rounded-lg border border-line bg-panel p-4 transition-colors hover:border-accent/60">
            <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-2" />
            <span>
              <span className="block text-sm font-semibold text-ink">{s.title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">{s.summary}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

import Link from "next/link";
import { navigation, site } from "@/lib/site";
import { Logo } from "./logo";

export function Footer({ workbook, counts }: { workbook: string; counts: { concepts: number; domains: number; researchers: number; supplementConcepts: number } }) {
  return (
    <footer className="mt-16 border-t border-line bg-panel/40">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_2fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <Logo />
            <span className="font-serif text-lg font-semibold">{site.name}</span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">{site.tagline}</p>
          <p className="mt-4 max-w-sm text-xs leading-relaxed text-muted">
            Catalogue content ({counts.concepts} concepts, {counts.domains} domains, {counts.researchers} researcher profiles) comes from the workbook{" "}
            <span className="font-mono text-ink">{workbook}</span> and from an editorial supplement of {counts.supplementConcepts} further concepts and related records, which are labelled
            “Supplement” wherever they appear. Attribution notes are reproduced as recorded and have not been independently verified.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            {navigation.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="text-muted hover:text-ink hover:underline">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/search" className="text-muted hover:text-ink hover:underline">
                Search
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line/60 px-4 py-4 text-center font-mono text-[0.68rem] text-muted">No tracking · No external API calls · Static site</div>
    </footer>
  );
}

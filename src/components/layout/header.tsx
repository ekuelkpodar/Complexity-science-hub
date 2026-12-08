"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { navigation, site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { SearchButton } from "@/components/search/search-button";
import { Logo } from "./logo";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function Header() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1500px] items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label={`${site.name} home`}>
          <Logo />
          <span className="font-serif text-lg font-semibold tracking-tight text-ink">{site.name}</span>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <SearchButton className="hidden sm:flex" />
          <SearchButton variant="icon" className="sm:hidden" />
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center rounded-md border border-line text-muted hover:text-ink xl:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X aria-hidden className="size-4" /> : <Menu aria-hidden className="size-4" />}
          </button>
        </div>
      </div>
      <nav aria-label="Primary" className="hidden border-t border-line/60 xl:block">
        <ul className="mx-auto flex max-w-[1500px] items-center gap-1 px-4 sm:px-6">
          {navigation.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "block border-b-2 px-2.5 py-2.5 text-[0.82rem] transition-colors",
                    active ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {menuOpen ? (
        <nav id="mobile-nav" aria-label="Primary mobile" className="border-t border-line bg-bg xl:hidden">
          <ul className="mx-auto grid max-w-[1500px] grid-cols-1 gap-0.5 px-4 py-3 sm:grid-cols-2 sm:px-6">
            {navigation.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={cn("block rounded-md px-3 py-2.5 text-sm", active ? "bg-panel text-accent" : "text-muted hover:bg-panel hover:text-ink")}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}

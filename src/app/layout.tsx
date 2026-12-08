import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { CommandPalette } from "@/components/search/command-palette";
import { SearchProvider } from "@/components/search/search-context";
import { metadata as dataset, stats } from "@/lib/data";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} — ${site.tagline}`, template: `%s · ${site.name}` },
  description: site.description,
  applicationName: site.name,
  openGraph: { type: "website", siteName: site.name, title: site.name, description: site.description, locale: "en_US" },
  twitter: { card: "summary", title: site.name, description: site.description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#101C24", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:text-bg">
          Skip to main content
        </a>
        <SearchProvider>
          <Header />
          <main id="main" className="flex-1">
            {children}
          </main>
          <Footer workbook={dataset.workbook} counts={{ concepts: stats.distinctConcepts, domains: stats.domains, researchers: stats.researcherProfiles, supplementConcepts: stats.supplement.concepts }} />
          <CommandPalette />
        </SearchProvider>
      </body>
    </html>
  );
}

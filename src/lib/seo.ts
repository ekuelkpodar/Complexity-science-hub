import type { Metadata } from "next";
import { site } from "./site";

/** Per-page metadata with canonical URL and Open Graph fields. `path` is the route without base path, e.g. "/concepts/emergence". */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  const canonical = `${site.basePath}${path === "/" ? "/" : `${path}/`}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title: `${title} · ${site.name}`, description, url: canonical, type: "article", siteName: site.name },
    twitter: { card: "summary", title: `${title} · ${site.name}`, description },
  };
}

export function JsonLdScript(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

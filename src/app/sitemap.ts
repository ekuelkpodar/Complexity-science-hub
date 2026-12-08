import type { MetadataRoute } from "next";
import { concepts, domains, researchers } from "@/lib/data";
import { learningPaths } from "@/lib/data/learning";
import { navigation, site } from "@/lib/site";
import { simulations } from "@/lib/simulations/registry";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const url = (path: string) => `${site.url}${site.basePath}${path === "/" ? "/" : `${path}/`}`;
  return [
    ...navigation.map((n) => ({ url: url(n.href), priority: n.href === "/" ? 1 : 0.8 })),
    ...domains.map((d) => ({ url: url(`/domains/${d.slug}`), priority: 0.7 })),
    ...concepts.map((c) => ({ url: url(`/concepts/${c.slug}`), priority: 0.6 })),
    ...researchers.map((r) => ({ url: url(`/researchers/${r.slug}`), priority: r.kind === "profile" ? 0.6 : 0.4 })),
    ...simulations.map((s) => ({ url: url(`/simulations/${s.slug}`), priority: 0.6 })),
    ...learningPaths.map((p) => ({ url: url(`/learning/${p.slug}`), priority: 0.5 })),
  ];
}

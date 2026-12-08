export const site = {
  name: "Complexity Atlas",
  tagline: "Explore the science of complexity.",
  description:
    "Discover the concepts, people and intellectual connections behind complex systems — from emergence and network science to biology, economics and cybernetics.",
  /** Public origin used for canonical URLs, the sitemap and Open Graph. Set NEXT_PUBLIC_SITE_URL when deploying. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "",
};

export const navigation = [
  { href: "/", label: "Home" },
  { href: "/concepts", label: "Concept Atlas" },
  { href: "/domains", label: "Scientific Domains" },
  { href: "/researchers", label: "Researchers" },
  { href: "/history", label: "History" },
  { href: "/originators", label: "Originators" },
  { href: "/graph", label: "Knowledge Graph" },
  { href: "/simulations", label: "Simulation Laboratory" },
  { href: "/learning", label: "Learning Paths" },
  { href: "/resources", label: "Research Resources" },
  { href: "/about", label: "About" },
] as const;

/** Prefix for fetch() calls to files served by the site itself. */
export const withBase = (path: string) => `${site.basePath}${path}`;

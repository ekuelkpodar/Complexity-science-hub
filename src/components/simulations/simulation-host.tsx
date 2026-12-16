"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

function Loading() {
  return (
    <div role="status" className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="aspect-[16/10] animate-pulse rounded-lg border border-line bg-panel" />
      <div className="h-64 animate-pulse rounded-lg border border-line bg-panel lg:h-auto" />
      <span className="sr-only">Loading simulation…</span>
    </div>
  );
}

/** Lazy-loaded simulation components keyed by registry slug. */
const COMPONENTS: Record<string, ComponentType> = {
  "game-of-life": dynamic(() => import("./game-of-life"), { ssr: false, loading: Loading }),
  "lorenz-attractor": dynamic(() => import("./lorenz-attractor"), { ssr: false, loading: Loading }),
  boids: dynamic(() => import("./boids"), { ssr: false, loading: Loading }),
  "logistic-map": dynamic(() => import("./logistic-map"), { ssr: false, loading: Loading }),
  "network-contagion": dynamic(() => import("./network-contagion"), { ssr: false, loading: Loading }),
  "kuramoto-synchronization": dynamic(() => import("./kuramoto"), { ssr: false, loading: Loading }),
  "predator-prey": dynamic(() => import("./predator-prey"), { ssr: false, loading: Loading }),
  "schelling-segregation": dynamic(() => import("./schelling"), { ssr: false, loading: Loading }),
  "reaction-diffusion": dynamic(() => import("./reaction-diffusion"), { ssr: false, loading: Loading }),
  "ising-model": dynamic(() => import("./ising"), { ssr: false, loading: Loading }),
  sandpile: dynamic(() => import("./sandpile"), { ssr: false, loading: Loading }),
  "watts-strogatz": dynamic(() => import("./watts-strogatz"), { ssr: false, loading: Loading }),
  "barabasi-albert": dynamic(() => import("./barabasi-albert"), { ssr: false, loading: Loading }),
  "cascading-failures": dynamic(() => import("./cascading-failures"), { ssr: false, loading: Loading }),
  "evolutionary-games": dynamic(() => import("./evolutionary-games"), { ssr: false, loading: Loading }),
  "nk-landscapes": dynamic(() => import("./nk-landscapes"), { ssr: false, loading: Loading }),
  percolation: dynamic(() => import("./percolation"), { ssr: false, loading: Loading }),
  "innovation-diffusion": dynamic(() => import("./innovation-diffusion"), { ssr: false, loading: Loading }),
  "artificial-life": dynamic(() => import("./artificial-life"), { ssr: false, loading: Loading }),
  "minority-game": dynamic(() => import("./minority-game"), { ssr: false, loading: Loading }),
};

export const implementedSimulationSlugs = Object.keys(COMPONENTS);

export function SimulationHost({ slug }: { slug: string }) {
  const Component = COMPONENTS[slug];
  return Component ? <Component /> : null;
}

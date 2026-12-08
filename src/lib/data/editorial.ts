import "server-only";
import type { Concept, Domain } from "@/types";
import { simulations, type SimulationEntry } from "@/lib/simulations/registry";
import { conceptById, pick } from "./index";

/** Simulations whose editorial concept list names this concept. */
export function simulationsForConcept(concept: Concept): SimulationEntry[] {
  return simulations.filter((s) => s.relatedConceptNames.includes(concept.name));
}

/** Simulations related to at least one concept of the domain. */
export function simulationsForDomain(domain: Domain): SimulationEntry[] {
  const names = new Set(pick(conceptById, domain.conceptIds).map((c) => c.name));
  return simulations.filter((s) => s.relatedConceptNames.some((n) => names.has(n)));
}

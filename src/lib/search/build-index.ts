import "server-only";
import { concepts, domainById, domains, history, originators, pick, researchers, trackById } from "@/lib/data";
import { learningPaths } from "@/lib/data/learning";
import { simulations } from "@/lib/simulations/registry";
import type { SearchDoc } from "@/types";

/** Flat search documents for every entity type. Serialised once at build time. */
export function buildSearchIndex(): SearchDoc[] {
  const docs: SearchDoc[] = [];
  for (const c of concepts) {
    docs.push({
      id: c.id,
      type: "concept",
      title: c.name,
      subtitle: pick(domainById, c.domainIds).map((d) => d.name).join(" · "),
      text: c.sourceEntries.map((e) => e.originatorNotes ?? "").find(Boolean) ?? "",
      href: `/concepts/${c.slug}`,
    });
  }
  for (const d of domains) {
    docs.push({ id: d.id, type: "domain", title: d.name, subtitle: `Domain ${d.order} · ${d.conceptIds.length} concepts`, text: "", href: `/domains/${d.slug}` });
  }
  for (const r of researchers) {
    docs.push({
      id: r.id,
      type: "researcher",
      title: r.name,
      subtitle: r.kind === "profile" ? [r.field, r.group].filter(Boolean).join(" · ") : "Named on the source map",
      text: r.contribution ?? "",
      href: `/researchers/${r.slug}`,
    });
  }
  for (const h of history) {
    docs.push({
      id: h.id,
      type: "history",
      title: h.contribution ?? h.mapConcept ?? h.id,
      subtitle: [h.originatorName, h.mapConcept, h.era].filter(Boolean).join(" · "),
      text: [h.trackId ? trackById.get(h.trackId)?.sourceLabel : "", h.matchingConceptName].filter(Boolean).join(" "),
      href: `/history?record=${h.id}`,
    });
  }
  for (const o of originators) {
    docs.push({
      id: o.id,
      type: "originator",
      title: o.conceptName ?? o.id,
      subtitle: o.text ?? "",
      text: "",
      href: `/originators?record=${o.id}`,
    });
  }
  for (const s of simulations) {
    docs.push({ id: `sim-${s.slug}`, type: "simulation", title: s.title, subtitle: s.summary, text: s.relatedConceptNames.join(" "), href: `/simulations/${s.slug}` });
  }
  for (const p of learningPaths) {
    docs.push({ id: `path-${p.slug}`, type: "learning", title: p.title, subtitle: p.summary, text: Object.values(p.stages).flat().join(" "), href: `/learning/${p.slug}` });
  }
  return docs;
}

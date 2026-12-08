"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Core, ElementDefinition } from "cytoscape";
import { ArrowLeft, ArrowRight, Crosshair, Download, ExternalLink, Maximize, Minimize, Minus, Plus, RotateCcw, Scan, Share2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SearchInput, Select } from "@/components/ui/input";
import { ProvenanceList } from "@/components/ui/provenance";
import {
  buildGraphIndex,
  degree,
  EDGE_TYPE_LABELS,
  EDGE_TYPE_ORDER,
  expand,
  neighborhood,
  NODE_COLORS,
  NODE_TYPE_LABELS,
  NODE_TYPE_ORDER,
  otherEnd,
  searchNodes,
  type GraphFilters,
  type GraphIndex,
} from "@/lib/graph";
import { withBase } from "@/lib/site";
import { cn, safeExternalUrl } from "@/lib/utils";
import type { EdgeType, GraphData, GraphEdge, GraphNode, NodeType } from "@/types";

const DEFAULT_FOCUS = "concept-emergence";
const MAX_NODES = 350;
const DEFAULT_NODE_TYPES: NodeType[] = ["concept", "domain", "researcher", "contribution", "track"];
const RELATION_PAGE = 8;
const VERIFICATION_LABEL = { "direct-workbook": "Direct from workbook", supplement: "From supplement", inferred: "Inferred" } as const;
const NODE_SIZE: Record<NodeType, number> = { domain: 26, concept: 18, track: 22, researcher: 14, contribution: 12, originator: 11, reference: 9 };

function toggled<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

function shortLabel(node: GraphNode): string {
  if (node.type !== "reference") return node.label;
  try {
    const url = new URL(node.label);
    const search = url.searchParams.get("search");
    return search ? `Wikipedia search: ${search}` : decodeURIComponent(url.pathname.split("/").pop() ?? node.label).replace(/_/g, " ");
  } catch {
    return node.label;
  }
}

/** Interactive, source-backed knowledge graph explorer. Renders local neighbourhoods only. */
/** Fit the graph to the viewport without blowing a handful of nodes up to fill it. */
function fitComfortably(cy: Core) {
  if (cy.destroyed()) return;
  cy.fit(undefined, 30);
  if (cy.zoom() > 1.4) {
    cy.zoom(1.4);
    cy.center();
  }
}

export function GraphExplorer() {
  const searchParams = useSearchParams();
  const focusParam = searchParams.get("focus");

  const [index, setIndex] = useState<GraphIndex | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [cy, setCy] = useState<Core | null>(null);
  const [engineError, setEngineError] = useState(false);

  const [focusOverride, setFocusOverride] = useState<string | null>(null);
  const [depth, setDepth] = useState(1);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [nodeTypes, setNodeTypes] = useState<Set<NodeType>>(() => new Set(DEFAULT_NODE_TYPES));
  const [edgeTypes, setEdgeTypes] = useState<Set<EdgeType>>(() => new Set(EDGE_TYPE_ORDER));
  const [domainId, setDomainId] = useState("");
  const [showInferred, setShowInferred] = useState(true);
  const [query, setQuery] = useState("");
  const [edgeInfo, setEdgeInfo] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());
  const [fullscreen, setFullscreen] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  // ---- data -----------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    fetch(withBase("/data/graph.json"))
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<GraphData>;
      })
      .then((data) => {
        if (cancelled) return;
        setIndex(buildGraphIndex(data));
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const focus = useMemo(() => {
    if (!index) return null;
    for (const id of [focusOverride, focusParam, DEFAULT_FOCUS]) if (id && index.nodes.has(id)) return id;
    return index.nodes.keys().next().value ?? null;
  }, [index, focusOverride, focusParam]);

  const filters = useMemo<GraphFilters>(
    () => ({ nodeTypes, edgeTypes, domainId: domainId || null, includeInferred: showInferred, maxNodes: MAX_NODES }),
    [nodeTypes, edgeTypes, domainId, showInferred],
  );

  const sub = useMemo(() => {
    if (!index || !focus) return null;
    let current = neighborhood(index, [focus], depth, filters);
    for (const id of expanded) current = expand(index, current, id, filters);
    return current;
  }, [index, focus, depth, filters, expanded]);

  const selectedId = selected && index?.nodes.has(selected) ? selected : focus;
  const selectedNode = selectedId ? index?.nodes.get(selectedId) : undefined;
  const domains = useMemo(() => (index ? [...index.nodes.values()].filter((n) => n.type === "domain") : []), [index]);
  const results = useMemo(() => (index && query.trim().length >= 2 ? searchNodes(index, query, 10) : []), [index, query]);

  const nodesInView = useMemo(() => {
    if (!index || !sub) return [];
    const nodes = [...sub.nodeIds].map((id) => index.nodes.get(id)).filter((n): n is GraphNode => n !== undefined);
    return NODE_TYPE_ORDER.map((type) => ({
      type,
      nodes: nodes.filter((n) => n.type === type).sort((a, b) => shortLabel(a).localeCompare(shortLabel(b))),
    })).filter((g) => g.nodes.length > 0);
  }, [index, sub]);

  const relations = useMemo(() => {
    if (!index || !selectedId) return [];
    const edges = index.adjacency.get(selectedId) ?? [];
    return EDGE_TYPE_ORDER.map((type) => ({ type, edges: edges.filter((e) => e.type === type) })).filter((g) => g.edges.length > 0);
  }, [index, selectedId]);

  // ---- actions --------------------------------------------------------------
  const focusOn = useCallback((id: string) => {
    setFocusOverride(id);
    setExpanded([]);
    setSelected(id);
    setQuery("");
  }, []);

  const expandNode = useCallback((id: string) => {
    setExpanded((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setSelected(id);
  }, []);

  const pickNode = (id: string) => {
    if (sub?.nodeIds.has(id)) setSelected(id);
    else focusOn(id);
  };

  const reset = () => {
    setFocusOverride(null);
    setDepth(1);
    setExpanded([]);
    setSelected(null);
    setNodeTypes(new Set(DEFAULT_NODE_TYPES));
    setEdgeTypes(new Set(EDGE_TYPE_ORDER));
    setDomainId("");
    setShowInferred(true);
    setQuery("");
    setEdgeInfo(null);
    cy?.fit(undefined, 30);
  };

  const exportJson = () => {
    if (!index || !sub) return;
    const payload = {
      description: "Complexity Atlas knowledge graph — subgraph currently displayed in the explorer.",
      focus,
      depth,
      truncated: sub.truncated,
      nodes: [...sub.nodeIds].map((id) => index.nodes.get(id)),
      edges: [...sub.edgeIds].map((id) => index.edges.get(id)),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `complexity-atlas-graph-${focus ?? "subgraph"}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const toggleFullscreen = () => {
    const el = rootRef.current;
    if (!el) return;
    if (document.fullscreenEnabled && typeof el.requestFullscreen === "function") {
      if (document.fullscreenElement) void document.exitFullscreen();
      else el.requestFullscreen().catch(() => setFullscreen((v) => !v));
    } else {
      setFullscreen((v) => !v); // CSS fallback where the Fullscreen API is unavailable
    }
  };

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (!cy || cy.destroyed()) return;
    const timer = window.setTimeout(() => {
      if (cy.destroyed()) return;
      cy.resize();
      fitComfortably(cy);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [cy, fullscreen]);

  // ---- cytoscape ------------------------------------------------------------
  useEffect(() => {
    const container = canvasRef.current;
    if (!container) return;
    let instance: Core | null = null;
    let cancelled = false;
    import("cytoscape")
      .then(({ default: cytoscape }) => {
        if (cancelled) return;
        instance = cytoscape({
          container,
          minZoom: 0.15,
          maxZoom: 4,
          style: [
            {
              selector: "node",
              style: {
                "background-color": "data(color)",
                width: "data(size)",
                height: "data(size)",
                label: "data(label)",
                color: "#EDF2ED",
                "font-size": 9,
                "min-zoomed-font-size": 7,
                "text-wrap": "ellipsis",
                "text-max-width": "120px",
                "text-valign": "bottom",
                "text-margin-y": 3,
                "text-outline-color": "#101C24",
                "text-outline-width": 2,
                "border-width": 1,
                "border-color": "#101C24",
              },
            },
            { selector: "node:selected", style: { "border-width": 3, "border-color": "#EDF2ED", "font-size": 11, "font-weight": "bold", "z-index": 10 } },
            { selector: "edge", style: { width: 1, "line-color": "#3F5964", "curve-style": "straight", opacity: 0.85 } },
            { selector: "edge[?inferred]", style: { "line-style": "dashed", "line-dash-pattern": [5, 4] } },
            { selector: "edge.near", style: { "line-color": "#89C8CE", width: 1.6, opacity: 1 } },
            { selector: "edge.hover", style: { "line-color": "#B8E39B", width: 2.2, opacity: 1 } },
          ],
        });
        const describe = (id: string) => setEdgeInfo(id);
        instance.on("tap", "node", (event) => setSelected(event.target.id() as string));
        instance.on("dbltap", "node", (event) => {
          const id = event.target.id() as string;
          setExpanded((prev) => (prev.includes(id) ? prev : [...prev, id]));
          setSelected(id);
        });
        instance.on("mouseover tap", "edge", (event) => {
          event.target.addClass("hover");
          describe(event.target.id() as string);
        });
        instance.on("mouseout", "edge", (event) => event.target.removeClass("hover"));
        setCy(instance);
      })
      .catch(() => {
        if (!cancelled) setEngineError(true);
      });
    return () => {
      cancelled = true;
      instance?.destroy();
    };
  }, []);

  // Sync displayed elements with the computed subgraph, keeping existing positions.
  useEffect(() => {
    if (!cy || cy.destroyed() || !index || !sub) return;
    const firstRun = cy.nodes().length === 0;
    const additions: ElementDefinition[] = [];
    cy.batch(() => {
      cy.elements()
        .filter((el) => (el.isNode() ? !sub.nodeIds.has(el.id()) : !sub.edgeIds.has(el.id())))
        .remove();
      for (const id of sub.nodeIds) {
        if (cy.getElementById(id).nonempty()) continue;
        const node = index.nodes.get(id);
        if (!node) continue;
        let anchor = { x: 0, y: 0 };
        for (const edge of index.adjacency.get(id) ?? []) {
          const present = cy.getElementById(otherEnd(edge, id));
          if (present.nonempty()) {
            anchor = present.position();
            break;
          }
        }
        additions.push({
          group: "nodes",
          data: { id, label: shortLabel(node), color: NODE_COLORS[node.type], size: NODE_SIZE[node.type], type: node.type },
          position: { x: anchor.x + (Math.random() - 0.5) * 120, y: anchor.y + (Math.random() - 0.5) * 120 },
        });
      }
      cy.add(additions);
      const edges: ElementDefinition[] = [];
      for (const id of sub.edgeIds) {
        if (cy.getElementById(id).nonempty()) continue;
        const edge = index.edges.get(id);
        if (edge) edges.push({ group: "edges", data: { id, source: edge.source, target: edge.target, inferred: edge.verificationStatus === "inferred" } });
      }
      cy.add(edges);
    });
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const layout = cy.layout({
      name: "cose",
      animate: !reduced,
      animationDuration: 500,
      randomize: firstRun,
      fit: true,
      padding: 30,
      nodeRepulsion: () => 12000,
      idealEdgeLength: () => 80,
      nodeOverlap: 12,
      gravity: 0.6,
      numIter: 800,
    } as Parameters<Core["layout"]>[0]);
    layout.one("layoutstop", () => fitComfortably(cy));
    layout.run();
    return () => {
      layout.stop();
    };
  }, [cy, index, sub]);

  useEffect(() => {
    if (!cy || cy.destroyed()) return;
    cy.batch(() => {
      cy.elements().unselect();
      cy.edges().removeClass("near");
      if (!selectedId) return;
      const node = cy.getElementById(selectedId);
      node.select();
      node.connectedEdges().addClass("near");
    });
  }, [cy, sub, selectedId]);

  const zoomBy = (factor: number) => {
    if (!cy || cy.destroyed()) return;
    cy.zoom({ level: cy.zoom() * factor, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
  };

  // ---- render helpers -------------------------------------------------------
  const describedEdge = edgeInfo && index ? index.edges.get(edgeInfo) : undefined;
  const nodeCount = sub?.nodeIds.size ?? 0;
  const edgeCount = sub?.edgeIds.size ?? 0;
  const selectedExternal = selectedNode?.type === "reference" ? safeExternalUrl(selectedNode.href) : null;

  const relationRow = (edge: GraphEdge) => {
    if (!index || !selectedId) return null;
    const other = index.nodes.get(otherEnd(edge, selectedId));
    if (!other) return null;
    const outgoing = edge.source === selectedId;
    return (
      <li key={edge.id} className="rounded-md border border-line/70 p-2">
        <button
          type="button"
          onClick={() => pickNode(other.id)}
          className="flex w-full items-start gap-1.5 text-left text-sm text-ink hover:text-accent"
          title={sub?.nodeIds.has(other.id) ? "Select this node" : "Refocus the graph on this node"}
        >
          {outgoing ? <ArrowRight aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted" /> : <ArrowLeft aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted" />}
          <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: NODE_COLORS[other.type] }} />
          <span className="min-w-0 break-words">
            <span className="sr-only">{outgoing ? "to " : "from "}</span>
            {shortLabel(other)} <span className="text-xs text-muted">({NODE_TYPE_LABELS[other.type]})</span>
          </span>
        </button>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Badge variant={edge.verificationStatus === "inferred" ? "warn" : edge.verificationStatus === "supplement" ? "teal" : "accent"}>{VERIFICATION_LABEL[edge.verificationStatus]}</Badge>
          <Badge title="Matching method">{edge.matchingMethod}</Badge>
        </div>
        <ProvenanceList items={edge.provenance.slice(0, 4)} className="mt-1.5" />
        {edge.provenance.length > 4 ? <p className="mt-1 font-mono text-[0.68rem] text-muted">+{edge.provenance.length - 4} more source rows</p> : null}
      </li>
    );
  };

  return (
    <div
      ref={rootRef}
      data-testid="graph-explorer"
      className={cn("bg-bg", fullscreen ? "h-screen overflow-y-auto p-4" : "", fullscreen && !(typeof document !== "undefined" && document.fullscreenElement) ? "fixed inset-0 z-50" : "")}
    >
      <div className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)_330px]">
        {/* Filters */}
        <Card className="space-y-5 p-4 lg:row-span-2 xl:row-span-1">
          <div className="relative">
            <SearchInput
              label="Search nodes"
              placeholder="Find a node…"
              data-testid="graph-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && results[0]) focusOn(results[0].id);
                if (e.key === "Escape") setQuery("");
              }}
              aria-controls="graph-search-results"
            />
            {query.trim().length >= 2 ? (
              <ul id="graph-search-results" aria-label="Matching nodes" className="mt-2 max-h-64 space-y-0.5 overflow-y-auto rounded-md border border-line bg-bg p-1">
                {results.length === 0 ? <li className="px-2 py-1.5 text-xs text-muted">No matching nodes.</li> : null}
                {results.map((node) => (
                  <li key={node.id}>
                    <button type="button" onClick={() => focusOn(node.id)} className="flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-sm text-ink hover:bg-panel">
                      <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: NODE_COLORS[node.type] }} />
                      <span className="min-w-0">
                        <span className="block truncate">{shortLabel(node)}</span>
                        <span className="block text-[0.68rem] text-muted">{NODE_TYPE_LABELS[node.type]}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <Select
            label="Scientific domain"
            value={domainId}
            onChange={(e) => {
              setDomainId(e.target.value);
              if (e.target.value) focusOn(e.target.value);
            }}
          >
            <option value="">All domains</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </Select>

          <label className="flex flex-col gap-1 text-xs text-muted">
            <span className="font-mono uppercase tracking-widest">Graph depth: {depth}</span>
            <input type="range" min={1} max={3} step={1} value={depth} data-testid="graph-depth" onChange={(e) => setDepth(Number(e.target.value))} aria-valuetext={`${depth} hop${depth === 1 ? "" : "s"} from the focus node`} />
          </label>

          <fieldset>
            <legend className="mb-2 font-mono text-xs uppercase tracking-widest text-muted">Node types</legend>
            <ul className="space-y-1.5">
              {NODE_TYPE_ORDER.map((type) => (
                <li key={type}>
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
                    <input type="checkbox" className="accent-accent" checked={nodeTypes.has(type)} onChange={() => setNodeTypes((s) => toggled(s, type))} />
                    <span aria-hidden className="size-2.5 rounded-full" style={{ background: NODE_COLORS[type] }} />
                    {NODE_TYPE_LABELS[type]}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>

          <fieldset>
            <legend className="mb-2 font-mono text-xs uppercase tracking-widest text-muted">Relationship types</legend>
            <ul className="space-y-1.5">
              {EDGE_TYPE_ORDER.map((type) => (
                <li key={type}>
                  <label className="flex cursor-pointer items-start gap-2 text-sm text-ink">
                    <input type="checkbox" className="mt-1 accent-accent" checked={edgeTypes.has(type)} onChange={() => setEdgeTypes((s) => toggled(s, type))} />
                    <span>
                      {EDGE_TYPE_LABELS[type]}
                      <span className="block font-mono text-[0.62rem] text-muted">{type}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-line pt-3 text-sm text-ink">
              <input type="checkbox" className="accent-accent" checked={showInferred} onChange={(e) => setShowInferred(e.target.checked)} />
              Show inferred links
              <svg aria-hidden width="26" height="6" className="ml-auto">
                <line x1="0" y1="3" x2="26" y2="3" stroke="#AABFBE" strokeWidth="1.5" strokeDasharray="5 4" />
              </svg>
            </label>
          </fieldset>
        </Card>

        {/* Graph */}
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <p data-testid="graph-status" aria-live="polite" className="mr-auto font-mono text-xs text-muted">
              {status === "ready" ? `${nodeCount} nodes · ${edgeCount} links shown` : status === "loading" ? "Loading graph data…" : "Graph data unavailable"}
            </p>
            <Button size="icon" aria-label="Zoom in" title="Zoom in" onClick={() => zoomBy(1.3)}>
              <Plus />
            </Button>
            <Button size="icon" aria-label="Zoom out" title="Zoom out" onClick={() => zoomBy(1 / 1.3)}>
              <Minus />
            </Button>
            <Button size="icon" aria-label="Fit graph to view" title="Fit to view" onClick={() => cy && fitComfortably(cy)}>
              <Scan />
            </Button>
            <Button size="sm" data-testid="graph-reset" onClick={reset}>
              <RotateCcw /> Reset
            </Button>
            <Button size="sm" onClick={toggleFullscreen} aria-pressed={fullscreen}>
              {fullscreen ? <Minimize /> : <Maximize />} {fullscreen ? "Exit fullscreen" : "Fullscreen"}
            </Button>
            <Button size="sm" variant="secondary" data-testid="graph-export" onClick={exportJson} disabled={!sub}>
              <Download /> Export JSON
            </Button>
          </div>

          {sub?.truncated ? (
            <p role="status" className="mb-2 rounded-md border border-warn/50 px-3 py-2 text-xs text-warn">
              Showing the first {MAX_NODES} nodes of this neighbourhood. Reduce the depth, switch off node types or pick a domain to see a complete view.
            </p>
          ) : null}

          <div className={cn("relative overflow-hidden rounded-lg border border-line bg-bg grid-backdrop", fullscreen ? "h-[72vh]" : "h-[480px] sm:h-[560px] xl:h-[640px]")}>
            <div
              ref={canvasRef}
              data-testid="graph-canvas"
              role="application"
              aria-label="Knowledge graph canvas. Drag to pan, scroll to zoom, click a node to select it, double-click to expand its neighbours. An accessible list of the nodes in view follows the graph."
              className="size-full"
            />
            {status !== "ready" || engineError ? (
              <div className="absolute inset-0 flex items-center justify-center bg-bg/80 p-6 text-center text-sm">
                {status === "loading" && !engineError ? <p className="text-muted">Loading graph data…</p> : null}
                {status === "error" ? <p className="text-warn">The graph data could not be loaded. Reload the page to try again.</p> : null}
                {engineError ? <p className="text-warn">The graph renderer could not be loaded. The node list and details below remain usable.</p> : null}
              </div>
            ) : null}
            <ul aria-label="Legend" className="pointer-events-none absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] flex-wrap gap-x-3 gap-y-1 rounded-md bg-bg/85 px-2 py-1.5 font-mono text-[0.65rem] text-muted">
              {NODE_TYPE_ORDER.filter((t) => nodeTypes.has(t) || nodesInView.some((g) => g.type === t)).map((type) => (
                <li key={type} className="flex items-center gap-1.5">
                  <span aria-hidden className="size-2 rounded-full" style={{ background: NODE_COLORS[type] }} />
                  {NODE_TYPE_LABELS[type]}
                </li>
              ))}
              <li className="flex items-center gap-1.5">
                <svg aria-hidden width="18" height="4">
                  <line x1="0" y1="2" x2="18" y2="2" stroke="#AABFBE" strokeWidth="1.5" strokeDasharray="4 3" />
                </svg>
                Inferred link
              </li>
            </ul>
          </div>

          <p className="mt-2 min-h-5 text-xs text-muted" aria-live="polite">
            {describedEdge && index ? (
              <>
                <span className="text-ink">{shortLabel(index.nodes.get(describedEdge.source) ?? { id: "", type: "concept", label: describedEdge.source, href: null })}</span>
                {" — "}
                <span className="font-mono text-accent-2">{describedEdge.type}</span>
                {" → "}
                <span className="text-ink">{shortLabel(index.nodes.get(describedEdge.target) ?? { id: "", type: "concept", label: describedEdge.target, href: null })}</span>
                {` · ${VERIFICATION_LABEL[describedEdge.verificationStatus].toLowerCase()} · ${describedEdge.matchingMethod}`}
              </>
            ) : (
              "Hover or tap a link to see its relationship type. Double-click a node to expand its neighbours."
            )}
          </p>

          <section aria-labelledby="graph-node-list-title" className="mt-4">
            <h2 id="graph-node-list-title" className="mb-2 font-sans text-sm font-semibold text-ink">
              Nodes in view
            </h2>
            <div data-testid="graph-node-list" className="max-h-72 space-y-3 overflow-y-auto rounded-lg border border-line bg-panel p-3">
              {nodesInView.length === 0 ? <p className="text-xs text-muted">No nodes to list yet.</p> : null}
              {nodesInView.map((group) => (
                <div key={group.type}>
                  <h3 className="mb-1.5 flex items-center gap-1.5 font-mono text-[0.68rem] uppercase tracking-widest text-muted">
                    <span aria-hidden className="size-2 rounded-full" style={{ background: NODE_COLORS[group.type] }} />
                    {NODE_TYPE_LABELS[group.type]} ({group.nodes.length})
                  </h3>
                  <ul className="flex flex-wrap gap-1.5">
                    {group.nodes.map((node) => (
                      <li key={node.id}>
                        <button
                          type="button"
                          aria-pressed={node.id === selectedId}
                          onClick={() => setSelected(node.id)}
                          className={cn(
                            "max-w-64 truncate rounded border px-2 py-1 text-xs",
                            node.id === selectedId ? "border-accent bg-accent/10 text-accent" : "border-line text-ink hover:border-muted/60",
                          )}
                        >
                          {shortLabel(node)}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Details */}
        <Card data-testid="graph-details" className="p-4 lg:col-start-2 xl:col-start-3 xl:max-h-[900px] xl:overflow-y-auto" aria-label="Node details">
          {selectedNode && selectedId ? (
            <>
              <p className="eyebrow flex items-center gap-1.5">
                <span aria-hidden className="size-2 rounded-full" style={{ background: NODE_COLORS[selectedNode.type] }} />
                {NODE_TYPE_LABELS[selectedNode.type]}
              </p>
              <h2 className="mt-1 break-words text-lg font-semibold text-ink">{shortLabel(selectedNode)}</h2>
              <p className="mt-1 font-mono text-[0.68rem] text-muted">
                {degree(index!, selectedId)} links in the full graph{selectedId === focus ? " · current focus" : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={() => expandNode(selectedId)} disabled={expanded.includes(selectedId)}>
                  <Share2 /> Expand neighbours
                </Button>
                <Button size="sm" onClick={() => focusOn(selectedId)} disabled={selectedId === focus && expanded.length === 0}>
                  <Crosshair /> Set as focus
                </Button>
              </div>
              {selectedNode.type === "reference" ? (
                selectedExternal ? (
                  <a href={selectedExternal} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-start gap-1.5 break-all text-sm text-accent underline-offset-4 hover:underline">
                    <ExternalLink aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                    {selectedNode.label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ) : (
                  <p className="mt-3 break-all text-sm text-muted">{selectedNode.label}</p>
                )
              ) : selectedNode.href ? (
                <Link href={selectedNode.href} className="mt-3 inline-flex items-center gap-1.5 text-sm text-accent underline-offset-4 hover:underline">
                  Open page <ArrowRight aria-hidden className="size-3.5" />
                </Link>
              ) : null}

              <h3 className="mt-5 border-t border-line pt-4 font-sans text-sm font-semibold text-ink">Relationships</h3>
              {relations.length === 0 ? <p className="mt-2 text-sm text-muted">This node has no recorded relationships.</p> : null}
              {relations.map((group) => {
                const key = `${selectedId}:${group.type}`;
                const open = openGroups.has(key);
                const shown = open ? group.edges : group.edges.slice(0, RELATION_PAGE);
                return (
                  <div key={group.type} className="mt-3">
                    <h4 className="mb-1.5 text-xs text-muted">
                      {EDGE_TYPE_LABELS[group.type]} <span className="font-mono">({group.edges.length})</span>
                    </h4>
                    <ul className="space-y-1.5">{shown.map(relationRow)}</ul>
                    {group.edges.length > RELATION_PAGE ? (
                      <Button size="sm" variant="ghost" className="mt-1.5" aria-expanded={open} onClick={() => setOpenGroups((s) => toggled(s, key))}>
                        {open ? "Show fewer" : `Show ${group.edges.length - RELATION_PAGE} more`}
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </>
          ) : (
            <p className="text-sm text-muted">{status === "error" ? "No graph data available." : "Select a node to see its details and source rows."}</p>
          )}
          <p className="mt-5 border-t border-line pt-3 text-xs text-muted">
            Full dataset:{" "}
            <a href={withBase("/data/graph.json")} className="text-accent underline underline-offset-4">
              graph.json
            </a>{" "}
            (all nodes and links with provenance).
          </p>
        </Card>
      </div>
    </div>
  );
}

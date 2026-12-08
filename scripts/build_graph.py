#!/usr/bin/env python3
"""Build the knowledge graph (data/processed/graph.json) from the processed datasets.

Every edge is derived from a source record. `verificationStatus` is
"direct-workbook" when a worksheet row states the link, "supplement" when a row
of data/supplement/*.csv states it, and "inferred" when it comes from
conservative exact-name text matching.

Usage: python3 scripts/build_graph.py   (run after import_excel.py)
"""
from __future__ import annotations

import hashlib
from collections import Counter, OrderedDict

from common import PROCESSED_DIR, read_json, write_json

NODE_TYPES = ["concept", "domain", "researcher", "contribution", "track", "originator", "reference"]
EDGE_TYPES = [
    "BELONGS_TO",
    "CONTRIBUTED_TO",
    "ASSOCIATED_WITH",
    "HAS_HISTORICAL_CONTRIBUTION",
    "HAS_ORIGINATOR_RECORD",
    "HAS_REFERENCE",
    "BELONGS_TO_TRACK",
]


RANK = {"inferred": 0, "supplement": 1, "direct-workbook": 2}


def stated(source: str) -> str:
    return "direct-workbook" if source == "workbook" else "supplement"


def main() -> int:
    concepts = read_json(PROCESSED_DIR / "concepts.json")
    domains = read_json(PROCESSED_DIR / "domains.json")
    researchers = read_json(PROCESSED_DIR / "researchers.json")
    history = read_json(PROCESSED_DIR / "history.json")
    originators = read_json(PROCESSED_DIR / "originators.json")
    tracks = read_json(PROCESSED_DIR / "tracks.json")

    nodes: "OrderedDict[str, dict]" = OrderedDict()
    edges: "OrderedDict[str, dict]" = OrderedDict()

    def node(node_id: str, node_type: str, label: str, href: str | None = None, **extra) -> None:
        if node_id not in nodes:
            nodes[node_id] = {"id": node_id, "type": node_type, "label": label, "href": href, **extra}

    def edge(source: str, target: str, edge_type: str, provenance: list, method: str, status: str) -> None:
        edge_id = f"e:{edge_type}:{source}:{target}"
        existing = edges.get(edge_id)
        if existing is None:
            edges[edge_id] = {
                "id": edge_id,
                "source": source,
                "target": target,
                "type": edge_type,
                "provenance": list(provenance),
                "matchingMethod": method,
                "verificationStatus": status,
            }
            return
        for p in provenance:
            if p not in existing["provenance"]:
                existing["provenance"].append(p)
        methods = existing["matchingMethod"].split("+")
        if method not in methods:
            existing["matchingMethod"] = "+".join(methods + [method])
        if RANK[status] > RANK[existing["verificationStatus"]]:
            existing["verificationStatus"] = status

    def reference(owner_id: str, ref: dict, provenance: list) -> None:
        ref_id = "ref-" + hashlib.sha1(ref["url"].encode("utf-8")).hexdigest()[:12]
        node(ref_id, "reference", ref["url"], ref["url"], referenceKind=ref["kind"], generatedByFormula=ref["generatedByFormula"])
        source = ref.get("source", "workbook")
        method = "supplement-row" if source == "supplement" else "workbook-formula" if ref["generatedByFormula"] else "workbook-cell"
        edge(owner_id, ref_id, "HAS_REFERENCE", provenance, method, stated(source))

    for d in domains:
        node(d["id"], "domain", d["name"], f"/domains/{d['slug']}", source=d["source"])
    for t in tracks:
        node(t["id"], "track", t["sourceLabel"], f"/history?track={t['slug']}")
    for c in concepts:
        node(c["id"], "concept", c["name"], f"/concepts/{c['slug']}", domainIds=c["domainIds"], source=c["source"])
        for entry in c["sourceEntries"]:
            p = {k: entry[k] for k in ("workbook", "worksheet", "row")}
            if c["source"] == "workbook":
                edge(c["id"], entry["domainId"], "BELONGS_TO", [p], "sheet-heading", "direct-workbook")
            else:
                edge(c["id"], entry["domainId"], "BELONGS_TO", [p], "supplement-row", "supplement")
        for ref in c["references"]:
            rows = [{k: e[k] for k in ("workbook", "worksheet", "row")} for e in c["sourceEntries"] if e["wikipediaUrl"] == ref["url"]]
            reference(c["id"], ref, rows)
    for r in researchers:
        node(r["id"], "researcher", r["name"], f"/researchers/{r['slug']}", researcherKind=r["kind"], source=r["source"])
        for ref in r["references"]:
            reference(r["id"], ref, r["provenance"][:1])
        for link in r["conceptLinks"]:
            status = {"direct": "direct-workbook", "supplement": "supplement"}.get(link["status"], "inferred")
            edge(r["id"], link["conceptId"], "ASSOCIATED_WITH", link["provenance"], link["method"], status)
    for h in history:
        label = h["contribution"] or h["mapConcept"] or h["id"]
        node(h["id"], "contribution", label, f"/history?record={h['id']}", era=h["era"], mapConcept=h["mapConcept"], source=h["source"])
        column = "workbook-column" if h["source"] == "workbook" else "supplement-row"
        if h["trackId"]:
            edge(h["id"], h["trackId"], "BELONGS_TO_TRACK", h["provenance"], column, stated(h["source"]))
        if h["researcherId"]:
            edge(h["researcherId"], h["id"], "CONTRIBUTED_TO", h["provenance"], column, stated(h["source"]))
        if h["conceptId"]:
            edge(h["conceptId"], h["id"], "HAS_HISTORICAL_CONTRIBUTION", h["provenance"],
                 "map-match-column" if h["source"] == "workbook" else "supplement-row", stated(h["source"]))
    for o in originators:
        node(o["id"], "originator", f"Originator record: {o['conceptName']}", f"/originators?record={o['id']}", source=o["source"])
        if o["conceptId"]:
            edge(o["conceptId"], o["id"], "HAS_ORIGINATOR_RECORD", o["provenance"],
                 "exact-concept-name" if o["source"] == "workbook" else "supplement-row", stated(o["source"]))

    violations = []
    for e in edges.values():
        for end in ("source", "target"):
            if e[end] not in nodes:
                violations.append({"edge": e["id"], "problem": f"{end} node missing", "nodeId": e[end]})
        if not e["provenance"]:
            violations.append({"edge": e["id"], "problem": "edge without provenance"})
        if e["type"] not in EDGE_TYPES:
            violations.append({"edge": e["id"], "problem": "unknown edge type"})
    connected = {e["source"] for e in edges.values()} | {e["target"] for e in edges.values()}
    isolated = [n["id"] for n in nodes.values() if n["id"] not in connected]

    graph = {
        "schema": {"nodeTypes": NODE_TYPES, "edgeTypes": EDGE_TYPES},
        "stats": {
            "nodes": len(nodes),
            "edges": len(edges),
            "nodesByType": dict(Counter(n["type"] for n in nodes.values())),
            "edgesByType": dict(Counter(e["type"] for e in edges.values())),
            "edgesByVerification": dict(Counter(e["verificationStatus"] for e in edges.values())),
            "isolatedNodes": len(isolated),
        },
        "integrity": {"violations": violations, "isolatedNodeIds": isolated},
        "nodes": list(nodes.values()),
        "edges": list(edges.values()),
    }
    write_json(PROCESSED_DIR / "graph.json", graph)
    print("Graph:", graph["stats"])
    print("Integrity violations:", len(violations))
    return 1 if violations else 0


if __name__ == "__main__":
    raise SystemExit(main())

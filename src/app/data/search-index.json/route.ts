import { buildSearchIndex } from "@/lib/search/build-index";

export const dynamic = "force-static";

/** Prerendered to /data/search-index.json and fetched lazily by the search UI. */
export function GET() {
  return Response.json(buildSearchIndex());
}

import { describe, expect, it } from "vitest";
import { clamp, paginate, plural, safeExternalUrl, wikipediaSearchUrl } from "@/lib/utils";

describe("safeExternalUrl", () => {
  it("accepts http and https", () => {
    expect(safeExternalUrl("https://en.wikipedia.org/wiki/Zipf's_Law")).toBe("https://en.wikipedia.org/wiki/Zipf's_Law");
    expect(safeExternalUrl("http://example.org")).toBe("http://example.org/");
  });
  it("rejects other protocols and malformed values", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,<script>", "file:///etc/passwd", "not a url", "", null, undefined]) {
      expect(safeExternalUrl(bad)).toBeNull();
    }
  });
});

describe("paginate", () => {
  const items = Array.from({ length: 50 }, (_, i) => i);
  it("slices pages of the requested size", () => {
    const p = paginate(items, 2, 24);
    expect(p.items[0]).toBe(24);
    expect(p.items.length).toBe(24);
    expect(p.pageCount).toBe(3);
    expect(paginate(items, 3, 24).items.length).toBe(2);
  });
  it("clamps out-of-range and invalid page numbers", () => {
    expect(paginate(items, 99, 24).page).toBe(3);
    expect(paginate(items, 0, 24).page).toBe(1);
    expect(paginate(items, Number.NaN, 24).page).toBe(1);
    expect(paginate([], 1, 24)).toMatchObject({ pageCount: 1, total: 0 });
  });
});

describe("small helpers", () => {
  it("pluralises, clamps and builds search links", () => {
    expect(plural(1, "row")).toBe("1 row");
    expect(plural(3, "row")).toBe("3 rows");
    expect(clamp(5, 0, 3)).toBe(3);
    expect(wikipediaSearchUrl("Erdős & Rényi")).toBe("https://en.wikipedia.org/w/index.php?search=Erd%C5%91s%20%26%20R%C3%A9nyi");
  });
});

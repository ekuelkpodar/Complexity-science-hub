import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Only http(s) URLs from the workbook are ever rendered as links. */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function wikipediaSearchUrl(term: string): string {
  return `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(term)}`;
}

export function paginate<T>(items: readonly T[], page: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const start = (current - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), page: current, pageCount, start, total: items.length };
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Leading paragraphs of a Wikipedia lead section, cut at a paragraph boundary
 * (or, for a single long paragraph, a sentence boundary) so no more than about `max` characters show.
 */
export function leadExcerpt(text: string, max = 1100): string[] {
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  let used = 0;
  for (const p of paragraphs) {
    if (out.length > 0 && used + p.length > max) break;
    if (p.length > max) {
      const sentences = p.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [p];
      let cut = "";
      for (const s of sentences) {
        if (cut && cut.length + s.length > max) break;
        cut += s;
      }
      out.push(cut.trim());
      break;
    }
    out.push(p);
    used += p.length;
  }
  return out;
}

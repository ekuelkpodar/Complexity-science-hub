import katex from "katex";
import "katex/dist/katex.min.css";

/** Server-rendered KaTeX. Input is authored in the simulation registry, never taken from the workbook. */
export function Tex({ tex, block }: { tex: string; block?: boolean }) {
  const html = katex.renderToString(tex, { displayMode: Boolean(block), throwOnError: false, output: "htmlAndMathml" });
  const Tag = block ? "div" : "span";
  return <Tag className={block ? "overflow-x-auto py-2 text-ink" : "text-ink"} dangerouslySetInnerHTML={{ __html: html }} />;
}

"use client";

import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel } from "./controls";
import { COLORS } from "./use-simulation";

export interface Series {
  key: string;
  name: string;
  color: string;
}

type AxisDomain = [number | "auto" | "dataMin" | "dataMax", number | "auto" | "dataMin" | "dataMax"];

/** Line chart in a titled panel, styled like the other simulation charts. */
export function SeriesChart<T extends object>({
  title,
  label,
  data,
  xKey,
  series,
  xLabel = "Step",
  yDomain,
  xDomain = ["dataMin", "dataMax"],
  xScale = "linear",
  yScale = "linear",
  referenceX,
  referenceY,
  height = "h-44",
  yFormat,
  xFormat,
}: {
  title: string;
  /** Text alternative for the chart. */
  label: string;
  data: T[];
  xKey: string;
  series: Series[];
  xLabel?: string;
  yDomain?: AxisDomain;
  xDomain?: AxisDomain;
  xScale?: "linear" | "log";
  yScale?: "linear" | "log";
  referenceX?: { value: number; label: string };
  referenceY?: { value: number; label: string };
  height?: string;
  yFormat?: (v: number) => string;
  xFormat?: (v: number) => string;
}) {
  return (
    <Panel title={title}>
      <div className={height} role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -12 }}>
            <CartesianGrid stroke={COLORS.line} strokeDasharray="2 4" />
            <XAxis
              dataKey={xKey as string}
              type="number"
              scale={xScale}
              domain={xDomain}
              stroke={COLORS.muted}
              tick={{ fontSize: 10 }}
              tickFormatter={xFormat}
              allowDataOverflow
            />
            <YAxis stroke={COLORS.muted} tick={{ fontSize: 10 }} domain={yDomain ?? ["auto", "auto"]} scale={yScale} tickFormatter={yFormat} allowDataOverflow />
            <Tooltip
              contentStyle={{ background: COLORS.panel, border: `1px solid ${COLORS.line}`, fontSize: 12 }}
              labelFormatter={(x) => `${xLabel} ${xFormat ? xFormat(Number(x)) : x}`}
              formatter={(v) => (typeof v === "number" ? (yFormat ? yFormat(v) : Number.isInteger(v) ? v : v.toFixed(3)) : v)}
            />
            {series.length > 1 ? <Legend wrapperStyle={{ fontSize: 11 }} /> : null}
            {referenceX ? <ReferenceLine x={referenceX.value} stroke={COLORS.warn} strokeDasharray="4 3" label={{ value: referenceX.label, fill: COLORS.warn, fontSize: 10, position: "insideTopRight" }} /> : null}
            {referenceY ? <ReferenceLine y={referenceY.value} stroke={COLORS.warn} strokeDasharray="4 3" label={{ value: referenceY.label, fill: COLORS.warn, fontSize: 10, position: "insideTopRight" }} /> : null}
            {series.map((s) => (
              <Line key={s.key} type="linear" dataKey={s.key} name={s.name} stroke={s.color} dot={false} strokeWidth={1.5} isAnimationActive={false} connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

/** Legend of coloured swatches. */
export function SwatchLegend({ items }: { items: { label: string; color: string; shape?: "dot" | "square" | "line" }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={item.shape === "line" ? "inline-block h-0.5 w-4" : item.shape === "square" ? "inline-block size-2.5 rounded-sm" : "inline-block size-2.5 rounded-full"}
            style={{ background: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** Appends a point and keeps the last `limit` points. */
export function pushLimited<T>(list: T[], item: T, limit: number): T[] {
  const next = list.length >= limit ? list.slice(list.length - limit + 1) : list.slice();
  next.push(item);
  return next;
}

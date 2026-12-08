"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function DomainBarChart({ data }: { data: { order: number; name: string; concepts: number }[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label={`Bar chart of concept counts for ${data.length} domains. ${data.map((d) => `${d.name}: ${d.concepts}`).join("; ")}.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
          <CartesianGrid stroke="#2C414A" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="order" tick={{ fill: "#AABFBE", fontSize: 11 }} tickLine={false} axisLine={{ stroke: "#2C414A" }} interval={0} />
          <YAxis tick={{ fill: "#AABFBE", fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: "rgba(137,200,206,0.08)" }}
            contentStyle={{ background: "#101C24", border: "1px solid #2C414A", borderRadius: 6, fontSize: 12 }}
            labelStyle={{ color: "#EDF2ED" }}
            itemStyle={{ color: "#B8E39B" }}
            labelFormatter={(_, payload) => {
              const p = payload?.[0]?.payload as { order: number; name: string } | undefined;
              return p ? `${p.order}. ${p.name}` : "";
            }}
          />
          <Bar dataKey="concepts" name="Concepts" fill="#89C8CE" radius={[2, 2, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

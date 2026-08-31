"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { ChartPoint } from "@/lib/types";

function normalize(points: ChartPoint[] | undefined) {
  return (points || []).map((point, index) => ({
    name: point.label || point.name || point.t || String(index + 1),
    value: Number(point.value ?? point.v ?? 0)
  }));
}

const tooltipStyle = {
  background: "#101712",
  border: "1px solid #1c2a20",
  borderRadius: 8,
  color: "#e7f0ea",
  fontSize: 12
};

type ChartProps = {
  data?: ChartPoint[];
  height?: number;
  color?: string;
};

export function ForestLineChart({ data, height = 220, color = "#3f8f55" }: ChartProps) {
  const rows = normalize(data);
  if (!rows.length) {
    return <p className="py-8 text-center text-sm text-forest-moss">Brak danych do wykresu.</p>;
  }
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <LineChart data={rows}>
          <CartesianGrid stroke="#1c2a20" strokeDasharray="3 3" />
          <XAxis dataKey="name" stroke="#7d9b84" fontSize={11} />
          <YAxis stroke="#7d9b84" fontSize={11} />
          <Tooltip contentStyle={tooltipStyle} />
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ForestAreaChart({ data, height = 220, color = "#3f8f55" }: ChartProps) {
  const rows = normalize(data);
  if (!rows.length) {
    return <p className="py-8 text-center text-sm text-forest-moss">Brak danych do wykresu.</p>;
  }
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <AreaChart data={rows}>
          <CartesianGrid stroke="#1c2a20" strokeDasharray="3 3" />
          <XAxis dataKey="name" stroke="#7d9b84" fontSize={11} />
          <YAxis stroke="#7d9b84" fontSize={11} />
          <Tooltip contentStyle={tooltipStyle} />
          <Area type="monotone" dataKey="value" stroke={color} fill={`${color}33`} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ForestBarChart({ data, height = 220, color = "#c9a227" }: ChartProps) {
  const rows = normalize(data);
  if (!rows.length) {
    return <p className="py-8 text-center text-sm text-forest-moss">Brak danych do wykresu.</p>;
  }
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <BarChart data={rows}>
          <CartesianGrid stroke="#1c2a20" strokeDasharray="3 3" />
          <XAxis dataKey="name" stroke="#7d9b84" fontSize={11} />
          <YAxis stroke="#7d9b84" fontSize={11} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

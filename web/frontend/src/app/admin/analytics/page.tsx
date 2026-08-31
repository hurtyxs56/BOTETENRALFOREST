"use client";

import { useState } from "react";
import { ForestAreaChart, ForestBarChart, ForestLineChart } from "@/components/Charts";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { formatNumber, formatPlaytime } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { AnalyticsPayload, ChartPoint } from "@/lib/types";

const RANGES = [
  { id: "day", label: "Dzień" },
  { id: "week", label: "Tydzień" },
  { id: "month", label: "Miesiąc" }
];

function series(data: AnalyticsPayload | null, key: string): ChartPoint[] {
  return data?.series?.[key] || [];
}

export default function AdminAnalyticsPage() {
  const [range, setRange] = useState("day");
  const query = useQuery<AnalyticsPayload>(`/analytics?range=${range}`);
  const totals = query.data?.totals || {};

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {RANGES.map((item) => (
          <button key={item.id} type="button" className={item.id === range ? "btn-accent" : "btn-ghost"} onClick={() => setRange(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <EmptyState loading={query.loading} error={query.error}>
        <div className="grid gap-4 md:grid-cols-3">
          <ForestCard title="Nowi gracze">{formatNumber(totals.newPlayers ?? 0, 0)}</ForestCard>
          <ForestCard title="Aktywni">{formatNumber(totals.activePlayers ?? totals.online ?? 0, 0)}</ForestCard>
          <ForestCard title="Średnia online">{formatNumber(totals.avgOnline ?? 0)}</ForestCard>
          <ForestCard title="Czas gry">{formatPlaytime(totals.playtimeMs)}</ForestCard>
          <ForestCard title="Dołączenia">{formatNumber(totals.joins ?? 0, 0)}</ForestCard>
          <ForestCard title="Wyjścia">{formatNumber(totals.quits ?? 0, 0)}</ForestCard>
          <ForestCard title="Discord">{formatNumber(totals.discordMembers ?? 0, 0)}</ForestCard>
          <ForestCard title="Tickety">{formatNumber(totals.tickets ?? 0, 0)}</ForestCard>
          <ForestCard title="Zakupy">{formatNumber(totals.orders ?? totals.purchases ?? 0, 0)}</ForestCard>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <ForestCard title="Online">
            <ForestAreaChart data={series(query.data, "online")} />
          </ForestCard>
          <ForestCard title="Dołączenia">
            <ForestBarChart data={series(query.data, "joins")} />
          </ForestCard>
          <ForestCard title="Czas gry">
            <ForestLineChart data={series(query.data, "playtime")} color="#c9a227" />
          </ForestCard>
          <ForestCard title="Zakupy">
            <ForestBarChart data={series(query.data, "orders")} />
          </ForestCard>
        </div>
      </EmptyState>
    </div>
  );
}

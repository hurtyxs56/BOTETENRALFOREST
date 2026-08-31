"use client";

import { ForestAreaChart, ForestBarChart } from "@/components/Charts";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { formatNumber, formatPlaytime } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { AnalyticsPayload, ChartPoint, ServerStatus } from "@/lib/types";

function seriesOf(data: AnalyticsPayload | null, key: string): ChartPoint[] {
  return data?.series?.[key] || [];
}

export default function AdminDashboardPage() {
  const server = useQuery<ServerStatus>("/server");
  const analytics = useQuery<AnalyticsPayload>("/analytics?range=day");
  const s = server.data;
  const totals = analytics.data?.totals || {};

  return (
    <div className="space-y-4">
      <EmptyState loading={server.loading} error={server.error}>
        <div className="grid gap-4 md:grid-cols-4 xl:grid-cols-7">
          <ForestCard title="Serwer">
            <StatusBadge online={Boolean(s?.online)} />
          </ForestCard>
          <ForestCard title="Gracze">
            <p className="font-serif text-2xl">
              {s?.playerCount ?? 0}
              <span className="text-sm text-forest-moss"> / {s?.maxPlayers ?? 0}</span>
            </p>
          </ForestCard>
          <ForestCard title="TPS">
            <p className="font-serif text-2xl">{formatNumber(s?.tps ?? 0)}</p>
          </ForestCard>
          <ForestCard title="MSPT">
            <p className="font-serif text-2xl">{formatNumber(s?.mspt ?? 0)} ms</p>
          </ForestCard>
          <ForestCard title="RAM">
            <p className="font-serif text-xl">
              {formatNumber((s?.ramUsedMb ?? 0) / 1024)} / {formatNumber((s?.ramMaxMb ?? 0) / 1024)} GB
            </p>
          </ForestCard>
          <ForestCard title="CPU">
            <p className="font-serif text-2xl">{formatNumber(s?.cpu ?? 0)}%</p>
          </ForestCard>
          <ForestCard title="PING">
            <p className="font-serif text-2xl">{formatNumber(s?.pingMs ?? 0, 0)} ms</p>
          </ForestCard>
        </div>
      </EmptyState>
      <EmptyState loading={analytics.loading} error={analytics.error}>
        <div className="grid gap-4 md:grid-cols-4">
          <ForestCard title="Łącznie graczy">{formatNumber(totals.players ?? totals.totalPlayers ?? s?.totals?.players ?? 0, 0)}</ForestCard>
          <ForestCard title="Online">{formatNumber(totals.online ?? s?.playerCount ?? 0, 0)}</ForestCard>
          <ForestCard title="Nowi gracze">{formatNumber(totals.newPlayers ?? 0, 0)}</ForestCard>
          <ForestCard title="Czas gry">{formatPlaytime(totals.playtimeMs ?? s?.totals?.playtimeMs)}</ForestCard>
          <ForestCard title="Wiadomości">{formatNumber(totals.messages ?? 0, 0)}</ForestCard>
          <ForestCard title="Tickety">{formatNumber(totals.tickets ?? 0, 0)}</ForestCard>
          <ForestCard title="Kary">{formatNumber(totals.punishments ?? 0, 0)}</ForestCard>
          <ForestCard title="Zakupy">{formatNumber(totals.orders ?? totals.purchases ?? 0, 0)}</ForestCard>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <ForestCard title="Gracze online">
            <ForestAreaChart data={seriesOf(analytics.data, "online")} />
          </ForestCard>
          <ForestCard title="Dołączenia">
            <ForestBarChart data={seriesOf(analytics.data, "joins")} />
          </ForestCard>
        </div>
      </EmptyState>
    </div>
  );
}

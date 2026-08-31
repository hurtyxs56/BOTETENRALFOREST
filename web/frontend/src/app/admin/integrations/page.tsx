"use client";

import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { useQuery } from "@/lib/useQuery";
import type { ServerStatus } from "@/lib/types";

type Integration = {
  name: string;
  ok?: boolean;
  online?: boolean;
  connected?: boolean;
  detail?: string;
  message?: string;
};

function rows(data: unknown, status?: ServerStatus | null): Integration[] {
  if (data && typeof data === "object") {
    const rec = data as Record<string, unknown>;
    const list = rec.integrations;
    if (Array.isArray(list)) return list as Integration[];
    return Object.entries(rec)
      .filter(([key]) => key !== "error")
      .map(([name, value]) => {
        if (value && typeof value === "object") {
          const item = value as Integration;
          return { ...item, name };
        }
        return { name, ok: Boolean(value), detail: String(value) };
      });
  }
  return [
    { name: "Minecraft", ok: Boolean(status?.online), detail: status?.ip },
    { name: "Discord", ok: Boolean(status?.discordInvite), detail: status?.discordInvite }
  ];
}

export default function AdminIntegrationsPage() {
  const integrations = useQuery<unknown>("/integrations");
  const status = useQuery<ServerStatus>("/status");
  const items = rows(integrations.data, status.data);

  return (
    <EmptyState loading={integrations.loading && !integrations.data} error={integrations.error && !integrations.data ? integrations.error : null}>
      <div className="grid gap-4 md:grid-cols-2">
        {items.length === 0 ? (
          <ForestCard>
            <p className="text-sm text-forest-moss">Brak integracji.</p>
          </ForestCard>
        ) : (
          items.map((item) => {
            const ok = item.ok ?? item.online ?? item.connected ?? false;
            return (
              <ForestCard key={item.name} title={item.name}>
                <StatusBadge online={ok} label={ok ? "POŁĄCZONO" : "BRAK POŁĄCZENIA"} />
                <p className="mt-3 text-sm text-forest-moss">{item.detail || item.message || "—"}</p>
              </ForestCard>
            );
          })
        )}
      </div>
    </EmptyState>
  );
}

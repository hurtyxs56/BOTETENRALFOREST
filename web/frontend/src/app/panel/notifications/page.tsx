"use client";

import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiPost, pickList } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { NotificationItem } from "@/lib/types";

export default function PanelNotificationsPage() {
  const query = useQuery<{ notifications?: NotificationItem[] }>("/notifications");
  const items = pickList<NotificationItem>(query.data, ["notifications"]);

  async function markAll() {
    await apiPost("/notifications/read-all");
    await query.reload();
  }

  async function markOne(id: string) {
    await apiPost(`/notifications/${id}/read`);
    await query.reload();
  }

  return (
    <ForestCard
      title="Powiadomienia"
      action={
        <button type="button" className="btn-ghost" onClick={() => void markAll()}>
          Oznacz wszystkie
        </button>
      }
    >
      <EmptyState loading={query.loading} error={query.error} empty={items.length === 0} emptyText="Brak powiadomień.">
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-lg border border-forest-border px-3 py-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-1 text-sm text-forest-moss">{item.body}</p>
                  <p className="mt-1 text-xs text-forest-muted">{formatDatePL(item.createdAt)}</p>
                </div>
                {!item.read && (
                  <button type="button" className="btn-ghost text-xs" onClick={() => void markOne(item.id)}>
                    Przeczytane
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </EmptyState>
    </ForestCard>
  );
}

"use client";

import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { pickList, pickObject } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatPlaytime } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { AccountLink, MinecraftPlayer, NotificationItem, ServerStatus } from "@/lib/types";

export default function PanelDashboardPage() {
  const { user } = useAuth();
  const status = useQuery<ServerStatus>("/status");
  const link = useQuery<{ link?: AccountLink | null }>("/link/status");
  const notes = useQuery<{ notifications?: NotificationItem[] }>("/notifications");
  const account = pickObject<AccountLink>(link.data, ["link"]) || user?.link || null;
  const player = (account?.player || null) as MinecraftPlayer | null;
  const notifications = pickList<NotificationItem>(notes.data, ["notifications"]).slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <ForestCard title="Konto">
          <p className="font-serif text-2xl">{user?.discordName}</p>
          <p className="mt-1 text-sm text-forest-moss">{account?.minecraftNick || "Konto Minecraft niepołączone"}</p>
          <Link href="/panel/minecraft" className="mt-3 inline-block text-sm text-forest-gold">
            Zarządzaj połączeniem →
          </Link>
        </ForestCard>
        <ForestCard title="Serwer">
          <EmptyState loading={status.loading} error={status.error}>
            <StatusBadge online={Boolean(status.data?.online)} />
            <p className="mt-3 text-sm text-forest-moss">
              {status.data?.playerCount ?? 0} / {status.data?.maxPlayers ?? 0} graczy
            </p>
          </EmptyState>
        </ForestCard>
        <ForestCard title="Czas gry">
          <p className="font-serif text-3xl">{formatPlaytime(player?.playtimeMs)}</p>
        </ForestCard>
      </div>
      <ForestCard title="Ostatnie powiadomienia" action={<Link href="/panel/notifications" className="text-sm text-forest-gold">Wszystkie</Link>}>
        <EmptyState loading={notes.loading} error={notes.error} empty={notifications.length === 0} emptyText="Brak powiadomień.">
          <ul className="space-y-3 text-sm">
            {notifications.map((item) => (
              <li key={item.id}>
                <p className="font-medium">{item.title}</p>
                <p className="text-forest-moss">{item.body}</p>
              </li>
            ))}
          </ul>
        </EmptyState>
      </ForestCard>
    </div>
  );
}

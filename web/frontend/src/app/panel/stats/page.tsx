"use client";

import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { pickObject } from "@/lib/api";
import { formatDatePL, formatMoney, formatPlaytime, kdr } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { AccountLink, MinecraftPlayer } from "@/lib/types";

export default function PanelStatsPage() {
  const link = useQuery<{ link?: AccountLink | null }>("/link/status");
  const account = pickObject<AccountLink>(link.data, ["link"]);
  const player = (account?.player || null) as MinecraftPlayer | null;

  return (
    <EmptyState loading={link.loading} error={link.error} empty={!player} emptyText="Połącz konto Minecraft, aby zobaczyć statystyki.">
      {player && (
        <div className="grid gap-4 md:grid-cols-3">
          <ForestCard title="Czas gry">
            <p className="font-serif text-3xl">{formatPlaytime(player.playtimeMs)}</p>
          </ForestCard>
          <ForestCard title="Zabójstwa">
            <p className="font-serif text-3xl">{player.kills}</p>
          </ForestCard>
          <ForestCard title="Śmierci">
            <p className="font-serif text-3xl">{player.deaths}</p>
          </ForestCard>
          <ForestCard title="K/D">
            <p className="font-serif text-3xl">{kdr(player.kills, player.deaths)}</p>
          </ForestCard>
          <ForestCard title="Saldo">
            <p className="font-serif text-2xl text-forest-gold">{formatMoney(player.balance)}</p>
          </ForestCard>
          <ForestCard title="Osiągnięcia">
            <p className="font-serif text-3xl">{player.achievements}</p>
          </ForestCard>
          <ForestCard title="Pierwsze wejście">{formatDatePL(player.firstJoin)}</ForestCard>
          <ForestCard title="Ostatnie wejście">{formatDatePL(player.lastJoin)}</ForestCard>
          <ForestCard title="Ostatnie wyjście">{formatDatePL(player.lastQuit)}</ForestCard>
        </div>
      )}
    </EmptyState>
  );
}

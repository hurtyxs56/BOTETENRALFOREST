"use client";

import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { pickList, pickObject } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import type { AccountLink, MinecraftPlayer, RankMapping } from "@/lib/types";

export default function PanelRanksPage() {
  const ranks = useQuery<{ ranks?: RankMapping[] }>("/ranks");
  const link = useQuery<{ link?: AccountLink | null }>("/link/status");
  const mappings = pickList<RankMapping>(ranks.data, ["ranks", "mappings"]);
  const player = pickObject<AccountLink>(link.data, ["link"])?.player as MinecraftPlayer | undefined;

  return (
    <div className="space-y-4">
      <ForestCard title="Twoja ranga">
        <p className="font-serif text-2xl text-forest-gold">{player?.rank || "Brak połączonego konta"}</p>
      </ForestCard>
      <ForestCard title="Mapowanie rang">
        <EmptyState loading={ranks.loading} error={ranks.error} empty={mappings.length === 0} emptyText="Brak zdefiniowanych rang.">
          <div className="space-y-2">
            {mappings.map((rank) => (
              <div key={rank.id} className="flex items-center justify-between rounded-lg border border-forest-border px-3 py-2 text-sm">
                <span style={{ color: rank.color }}>{rank.mcRank}</span>
                <span className="text-forest-moss">Discord: {rank.discordRole}</span>
              </div>
            ))}
          </div>
        </EmptyState>
      </ForestCard>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { PageHeader } from "@/components/PageHeader";
import { formatDatePL, formatMoney, formatPlaytime } from "@/lib/format";
import { pickList } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import type { MinecraftPlayer } from "@/lib/types";

const CATEGORIES = [
  { id: "playtime", label: "Czas gry" },
  { id: "kills", label: "Zabójstwa" },
  { id: "economy", label: "Ekonomia" },
  { id: "achievements", label: "Osiągnięcia" },
  { id: "activity", label: "Aktywność" }
] as const;

function metric(category: string, player: MinecraftPlayer) {
  switch (category) {
    case "kills":
      return String(player.kills);
    case "economy":
      return formatMoney(player.balance);
    case "achievements":
      return String(player.achievements);
    case "activity":
      return formatDatePL(player.lastJoin);
    default:
      return formatPlaytime(player.playtimeMs);
  }
}

export default function RankingPage() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]["id"]>("playtime");
  const query = useQuery<{ category?: string; players?: MinecraftPlayer[] }>(`/leaderboard?category=${category}`);
  const players = pickList<MinecraftPlayer>(query.data, ["players"]);

  return (
    <div className="space-y-6">
      <PageHeader kicker="Top gracze" title="Ranking" subtitle="Najlepsi gracze Eternal Forest w wybranych kategoriach." />
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setCategory(item.id)}
            className={item.id === category ? "btn-accent" : "btn-ghost"}
          >
            {item.label}
          </button>
        ))}
      </div>
      <ForestCard>
        <EmptyState loading={query.loading} error={query.error} empty={players.length === 0} emptyText="Brak graczy w tym rankingu.">
          <div className="overflow-x-auto">
            <table className="rank-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Gracz</th>
                  <th>Ranga</th>
                  <th>Wynik</th>
                </tr>
              </thead>
              <tbody>
                {players.map((player, index) => (
                  <tr key={player.id || player.uuid}>
                    <td>
                      <span className={`rank-medal ${index < 3 ? `is-${index + 1}` : ""}`}>{index + 1}</span>
                    </td>
                    <td>
                      <Link href={`/players/${encodeURIComponent(player.nick)}`} className="font-medium hover:text-forest-gold">
                        {player.nick}
                      </Link>
                    </td>
                    <td className="text-forest-moss">{player.rank}</td>
                    <td className="text-forest-gold">{metric(category, player)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </EmptyState>
      </ForestCard>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { pickList } from "@/lib/api";
import { formatDatePL, formatPlaytime } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { MinecraftPlayer } from "@/lib/types";

export default function AdminPlayersPage() {
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const query = useQuery<{ players?: MinecraftPlayer[] }>(`/players?q=${encodeURIComponent(submitted)}&take=100`);
  const players = pickList<MinecraftPlayer>(query.data, ["players"]);

  return (
    <ForestCard title="Gracze">
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(q.trim());
        }}
      >
        <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nick lub UUID" />
        <button type="submit" className="btn-accent">
          Szukaj
        </button>
      </form>
      <EmptyState loading={query.loading} error={query.error} empty={players.length === 0} emptyText="Brak graczy.">
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left">
            <thead className="text-forest-moss">
              <tr>
                <th className="pb-2">Nick</th>
                <th className="pb-2">Ranga</th>
                <th className="pb-2">Status</th>
                <th className="pb-2">Czas gry</th>
                <th className="pb-2">Ostatnio</th>
              </tr>
            </thead>
            <tbody>
              {players.map((player) => (
                <tr key={player.id || player.uuid} className="border-t border-forest-border">
                  <td className="py-2">
                    <Link href={`/players/${encodeURIComponent(player.nick)}`} className="hover:text-forest-gold">
                      {player.nick}
                    </Link>
                  </td>
                  <td>{player.rank}</td>
                  <td>
                    <StatusBadge online={player.online} />
                  </td>
                  <td>{formatPlaytime(player.playtimeMs)}</td>
                  <td>{formatDatePL(player.lastJoin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </EmptyState>
    </ForestCard>
  );
}

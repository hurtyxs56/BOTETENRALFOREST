"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { PlayerCard } from "@/components/PlayerCard";
import { pickList } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import type { MinecraftPlayer } from "@/lib/types";

export default function PlayersPage() {
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const query = useQuery<{ players?: MinecraftPlayer[] }>(`/players?q=${encodeURIComponent(submitted)}&take=50`);
  const players = pickList<MinecraftPlayer>(query.data, ["players"]);

  return (
    <div className="space-y-6">
      <PageHeader kicker="Społeczność" title="Gracze" subtitle="Wyszukaj konto Minecraft i otwórz publiczny profil." />
      <form
        className="flex gap-2"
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
      <EmptyState loading={query.loading} error={query.error} empty={players.length === 0} emptyText="Nie znaleziono graczy.">
        <div className="grid gap-3 md:grid-cols-2">
          {players.map((player) => (
            <PlayerCard key={player.id || player.uuid} player={player} href={`/players/${encodeURIComponent(player.nick)}`} />
          ))}
        </div>
      </EmptyState>
    </div>
  );
}

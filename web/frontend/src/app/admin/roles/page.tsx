"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiDelete, apiPost, pickList } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import type { RankMapping } from "@/lib/types";

export default function AdminRolesPage() {
  const query = useQuery<{ ranks?: RankMapping[] }>("/ranks");
  const ranks = pickList<RankMapping>(query.data, ["ranks", "mappings"]);
  const [mcRank, setMcRank] = useState("");
  const [discordRole, setDiscordRole] = useState("");
  const [color, setColor] = useState("#7d9b84");
  const [priority, setPriority] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    try {
      await apiPost("/ranks", { mcRank, discordRole, color, priority });
      setMcRank("");
      setDiscordRole("");
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się dodać mapowania");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ForestCard title="Minecraft → Discord">
        <EmptyState loading={query.loading} error={query.error} empty={ranks.length === 0} emptyText="Brak mapowań rang.">
          <ul className="space-y-2">
            {ranks.map((rank) => (
              <li key={rank.id} className="flex items-center justify-between rounded-lg border border-forest-border px-3 py-2 text-sm">
                <span>
                  <span style={{ color: rank.color }}>{rank.mcRank}</span>
                  <span className="text-forest-moss"> → {rank.discordRole}</span>
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={async () => {
                    try {
                      await apiDelete(`/ranks/${rank.id}`);
                      await query.reload();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Nie udało się usunąć rangi");
                    }
                  }}
                >
                  Usuń
                </button>
              </li>
            ))}
          </ul>
        </EmptyState>
      </ForestCard>
      <ForestCard title="Nowe mapowanie">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <input className="field" value={mcRank} onChange={(e) => setMcRank(e.target.value)} placeholder="Ranga Minecraft" required />
          <input className="field" value={discordRole} onChange={(e) => setDiscordRole(e.target.value)} placeholder="Rola Discord (ID lub nazwa)" required />
          <input className="field" value={color} onChange={(e) => setColor(e.target.value)} placeholder="#7d9b84" />
          <input className="field" type="number" value={priority} onChange={(e) => setPriority(Number(e.target.value))} />
          {error && <p className="text-sm text-[#e0a0a0]">{error}</p>}
          <button type="submit" className="btn-accent">
            Dodaj
          </button>
        </form>
      </ForestCard>
    </div>
  );
}

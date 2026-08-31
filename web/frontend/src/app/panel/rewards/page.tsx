"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiPost, pickList } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import type { Reward } from "@/lib/types";

export default function PanelRewardsPage() {
  const query = useQuery<{ rewards?: Reward[] }>("/rewards");
  const rewards = pickList<Reward>(query.data, ["rewards"]);
  const [message, setMessage] = useState<string | null>(null);

  async function claim(id: string) {
    setMessage(null);
    try {
      await apiPost(`/rewards/${id}/claim`);
      setMessage("Nagroda została odebrana.");
      await query.reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Nie udało się odebrać nagrody");
    }
  }

  return (
    <div className="space-y-4">
      {message && <p className="text-sm text-forest-gold">{message}</p>}
      <EmptyState loading={query.loading} error={query.error} empty={rewards.length === 0} emptyText="Brak dostępnych nagród.">
        <div className="grid gap-4 md:grid-cols-2">
          {rewards.map((reward) => (
            <ForestCard key={reward.id} title={reward.name}>
              <p className="text-sm text-forest-moss">{reward.description}</p>
              <p className="mt-2 text-xs text-forest-muted">Wymaganie: {reward.requirement}</p>
              <button type="button" className="btn-accent mt-4" disabled={reward.claimed} onClick={() => void claim(reward.id)}>
                {reward.claimed ? "Odebrano" : "Odbierz"}
              </button>
            </ForestCard>
          ))}
        </div>
      </EmptyState>
    </div>
  );
}

"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { apiPost, pickList } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { Giveaway } from "@/lib/types";

export default function AdminGiveawaysPage() {
  const query = useQuery<{ giveaways?: Giveaway[] }>("/giveaways");
  const items = pickList<Giveaway>(query.data, ["giveaways"]);
  const [prize, setPrize] = useState("");
  const [winnersCount, setWinnersCount] = useState(1);
  const [endsAt, setEndsAt] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    try {
      await apiPost("/giveaways", { prize, winnersCount, endsAt });
      setPrize("");
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się utworzyć giveaway");
    }
  }

  async function act(id: string, action: "end" | "cancel") {
    try {
      await apiPost(`/giveaways/${id}/${action}`);
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Akcja nie powiodła się");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ForestCard title="Lista">
        <EmptyState loading={query.loading} error={query.error} empty={items.length === 0} emptyText="Brak giveawayów.">
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id} className="rounded-lg border border-forest-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">{item.prize}</p>
                  <StatusBadge label={item.status} />
                </div>
                <p className="mt-1 text-sm text-forest-moss">
                  Zwycięzcy: {item.winnersCount} · Koniec: {formatDatePL(item.endsAt)}
                </p>
                {item.winners && item.winners.length > 0 && <p className="mt-1 text-sm text-forest-gold">{item.winners.join(", ")}</p>}
                <div className="mt-3 flex gap-2">
                  <button type="button" className="btn-accent" onClick={() => void act(item.id, "end")}>
                    Zakończ
                  </button>
                  <button type="button" className="btn-ghost" onClick={() => void act(item.id, "cancel")}>
                    Anuluj
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </EmptyState>
      </ForestCard>
      <ForestCard title="Nowy giveaway">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <input className="field" value={prize} onChange={(e) => setPrize(e.target.value)} placeholder="Nagroda" required />
          <input className="field" type="number" min={1} value={winnersCount} onChange={(e) => setWinnersCount(Number(e.target.value))} />
          <input className="field" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} required />
          {error && <p className="text-sm text-[#e0a0a0]">{error}</p>}
          <button type="submit" className="btn-accent">
            START
          </button>
        </form>
      </ForestCard>
    </div>
  );
}

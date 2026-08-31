"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiPost, pickList } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { MinecraftPlayer } from "@/lib/types";

export default function AdminEconomyPage() {
  const query = useQuery<{ players?: MinecraftPlayer[] }>("/leaderboard?category=economy");
  const players = pickList<MinecraftPlayer>(query.data, ["players"]);
  const [nick, setNick] = useState("");
  const [amount, setAmount] = useState("0");
  const [message, setMessage] = useState<string | null>(null);

  async function adjust() {
    setMessage(null);
    try {
      await apiPost("/economy/adjust", { nick, amount: Number(amount) });
      setMessage("Saldo zostało zaktualizowane.");
      await query.reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Nie udało się zmienić salda");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <ForestCard title="Salda graczy">
        <EmptyState loading={query.loading} error={query.error} empty={players.length === 0} emptyText="Brak danych ekonomicznych.">
          <div className="overflow-x-auto text-sm">
            <table className="w-full text-left">
              <thead className="text-forest-moss">
                <tr>
                  <th className="pb-2">Gracz</th>
                  <th className="pb-2">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {players.map((player) => (
                  <tr key={player.id || player.uuid} className="border-t border-forest-border">
                    <td className="py-2">
                      <button type="button" className="hover:text-forest-gold" onClick={() => setNick(player.nick)}>
                        {player.nick}
                      </button>
                    </td>
                    <td className="text-forest-gold">{formatMoney(player.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </EmptyState>
      </ForestCard>
      <ForestCard title="Korekta salda">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void adjust();
          }}
        >
          <input className="field" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="Nick" required />
          <input className="field" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Kwota (+/-)" required />
          {message && <p className="text-sm text-forest-gold">{message}</p>}
          <button type="submit" className="btn-accent w-full">
            Zastosuj
          </button>
        </form>
      </ForestCard>
    </div>
  );
}

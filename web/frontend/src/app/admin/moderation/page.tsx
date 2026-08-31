"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { apiPost, pickList } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { Punishment } from "@/lib/types";

export default function AdminModerationPage() {
  const query = useQuery<{ punishments?: Punishment[] }>("/moderation");
  const punishments = pickList<Punishment>(query.data, ["punishments", "logs"]);
  const [nick, setNick] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function warn() {
    setMessage(null);
    try {
      await apiPost("/moderation/warn", { nick, reason });
      setNick("");
      setReason("");
      await query.reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Nie udało się dodać ostrzeżenia");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <ForestCard title="Kary">
        <EmptyState loading={query.loading} error={query.error} empty={punishments.length === 0} emptyText="Brak kar.">
          <div className="overflow-x-auto text-sm">
            <table className="w-full text-left">
              <thead className="text-forest-moss">
                <tr>
                  <th className="pb-2">Gracz</th>
                  <th className="pb-2">Typ</th>
                  <th className="pb-2">Powód</th>
                  <th className="pb-2">Staff</th>
                  <th className="pb-2">Data</th>
                </tr>
              </thead>
              <tbody>
                {punishments.map((row) => (
                  <tr key={row.id} className="border-t border-forest-border">
                    <td className="py-2">{row.targetNick}</td>
                    <td>
                      <StatusBadge tone={row.active ? "warn" : "neutral"} label={row.type} />
                    </td>
                    <td>{row.reason}</td>
                    <td>{row.staffName}</td>
                    <td>{formatDatePL(row.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </EmptyState>
      </ForestCard>
      <ForestCard title="Ostrzeżenie">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void warn();
          }}
        >
          <input className="field" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="Nick" required />
          <textarea className="field min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Powód" required />
          {message && <p className="text-sm text-[#e0a0a0]">{message}</p>}
          <button type="submit" className="btn-accent w-full">
            WARN
          </button>
        </form>
      </ForestCard>
    </div>
  );
}

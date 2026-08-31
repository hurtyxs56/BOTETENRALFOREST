"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { apiPost, pickList } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { Ticket } from "@/lib/types";

function ticketTone(status: Ticket["status"]) {
  if (status === "OPEN") return "ok" as const;
  if (status === "PENDING") return "warn" as const;
  return "bad" as const;
}

export default function PanelTicketsPage() {
  const query = useQuery<{ tickets?: Ticket[] }>("/tickets");
  const tickets = pickList<Ticket>(query.data, ["tickets"]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("ogolne");
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    try {
      await apiPost("/tickets", { title, category, content });
      setTitle("");
      setContent("");
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się utworzyć ticketu");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ForestCard title="Moje tickety">
        <EmptyState loading={query.loading} error={query.error} empty={tickets.length === 0} emptyText="Nie masz jeszcze ticketów.">
          <ul className="space-y-3">
            {tickets.map((ticket) => (
              <li key={ticket.id}>
                <Link href={`/panel/tickets/${ticket.id}`} className="flex items-center justify-between gap-3 rounded-lg border border-forest-border px-3 py-2 hover:border-forest-accent/40">
                  <div>
                    <p className="text-sm font-medium">
                      #{ticket.number} — {ticket.title}
                    </p>
                    <p className="text-xs text-forest-moss">{formatDatePL(ticket.createdAt)}</p>
                  </div>
                  <StatusBadge tone={ticketTone(ticket.status)} label={ticket.status === "OPEN" ? "OTWARTY" : ticket.status === "CLOSED" ? "ZAMKNIĘTY" : "OCZEKUJE"} />
                </Link>
              </li>
            ))}
          </ul>
        </EmptyState>
      </ForestCard>
      <ForestCard title="Nowy ticket">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <label className="block">
            <span className="label">Tytuł</span>
            <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label className="block">
            <span className="label">Kategoria</span>
            <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="ogolne">Ogólne</option>
              <option value="ranga">Ranga</option>
              <option value="zakup">Zakup</option>
              <option value="bug">Błąd</option>
              <option value="odwolanie">Odwołanie</option>
            </select>
          </label>
          <label className="block">
            <span className="label">Wiadomość</span>
            <textarea className="field min-h-32" value={content} onChange={(e) => setContent(e.target.value)} required />
          </label>
          {error && <p className="text-sm text-[#e0a0a0]">{error}</p>}
          <button type="submit" className="btn-accent">
            Utwórz ticket
          </button>
        </form>
      </ForestCard>
    </div>
  );
}

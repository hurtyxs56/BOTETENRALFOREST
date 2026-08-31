"use client";

import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { pickList } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { Ticket } from "@/lib/types";

export default function AdminTicketsPage() {
  const query = useQuery<{ tickets?: Ticket[] }>("/tickets?scope=all");
  const tickets = pickList<Ticket>(query.data, ["tickets"]);

  return (
    <ForestCard title="Tickety">
      <EmptyState loading={query.loading} error={query.error} empty={tickets.length === 0} emptyText="Brak ticketów.">
        <ul className="space-y-2">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <Link href={`/admin/tickets/${ticket.id}`} className="flex items-center justify-between rounded-lg border border-forest-border px-3 py-2 hover:border-forest-accent/40">
                <div>
                  <p className="text-sm font-medium">
                    #{ticket.number} — {ticket.title}
                  </p>
                  <p className="text-xs text-forest-moss">
                    {ticket.author?.discordName || "Gracz"} · {formatDatePL(ticket.createdAt)}
                  </p>
                </div>
                <StatusBadge tone={ticket.status === "OPEN" ? "ok" : ticket.status === "CLOSED" ? "bad" : "warn"} label={ticket.status} />
              </Link>
            </li>
          ))}
        </ul>
      </EmptyState>
    </ForestCard>
  );
}

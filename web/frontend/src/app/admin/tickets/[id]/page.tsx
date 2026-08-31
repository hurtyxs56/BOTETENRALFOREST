"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { apiPatch, apiPost, pickList, pickObject } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { Ticket, TicketMessage } from "@/lib/types";

export default function AdminTicketThreadPage() {
  const params = useParams<{ id: string }>();
  const query = useQuery<unknown>(`/tickets/${params.id}`);
  const ticket = pickObject<Ticket>(query.data, ["ticket"]);
  const messages = ticket?.messages || pickList<TicketMessage>(query.data, ["messages"]);
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setError(null);
    try {
      await apiPost(`/tickets/${params.id}/messages`, { content });
      setContent("");
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się wysłać odpowiedzi");
    }
  }

  async function setStatus(status: Ticket["status"]) {
    try {
      await apiPatch(`/tickets/${params.id}`, { status });
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się zmienić statusu");
    }
  }

  return (
    <div className="space-y-4">
      <Link href="/admin/tickets" className="text-sm text-forest-gold">
        ← Tickety
      </Link>
      <EmptyState loading={query.loading} error={query.error} empty={!ticket} emptyText="Ticket nie istnieje.">
        {ticket && (
          <ForestCard title={`#${ticket.number} — ${ticket.title}`} action={<StatusBadge label={ticket.status} />}>
            <div className="mb-4 flex flex-wrap gap-2">
              <button type="button" className="btn-ghost" onClick={() => void setStatus("OPEN")}>
                Otwórz
              </button>
              <button type="button" className="btn-ghost" onClick={() => void setStatus("PENDING")}>
                Oczekuje
              </button>
              <button type="button" className="btn-danger" onClick={() => void setStatus("CLOSED")}>
                Zamknij
              </button>
            </div>
            <div className="forest-scroll max-h-[420px] space-y-3 overflow-y-auto">
              {messages.length === 0 ? (
                <p className="text-sm text-forest-moss">Brak wiadomości.</p>
              ) : (
                messages.map((message) => (
                  <article key={message.id} className="rounded-lg border border-forest-border px-3 py-2">
                    <p className="text-xs text-forest-moss">
                      {message.author?.discordName || (message.fromStaff ? "Staff" : "Gracz")} · {formatDatePL(message.createdAt)}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{message.content}</p>
                  </article>
                ))
              )}
            </div>
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <textarea className="field min-h-24" value={content} onChange={(e) => setContent(e.target.value)} required />
              {error && <p className="text-sm text-[#e0a0a0]">{error}</p>}
              <button type="submit" className="btn-accent">
                Odpowiedz
              </button>
            </form>
          </ForestCard>
        )}
      </EmptyState>
    </div>
  );
}

"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiDelete, apiPost, pickList } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { EventItem } from "@/lib/types";

export default function AdminEventsPage() {
  const query = useQuery<{ events?: EventItem[] }>("/events?scope=all");
  const events = pickList<EventItem>(query.data, ["events"]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [reward, setReward] = useState("");
  const [location, setLocation] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    try {
      await apiPost("/events", { title, description, startsAt, reward, location, published: true });
      setTitle("");
      setDescription("");
      setReward("");
      setLocation("");
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się dodać eventu");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ForestCard title="Eventy">
        <EmptyState loading={query.loading} error={query.error} empty={events.length === 0} emptyText="Brak eventów.">
          <ul className="space-y-3">
            {events.map((event) => (
              <li key={event.id} className="rounded-lg border border-forest-border p-3">
                <p className="font-medium">{event.title}</p>
                <p className="text-sm text-forest-gold">{formatDatePL(event.startsAt)}</p>
                <p className="mt-1 text-sm text-forest-moss">{event.description}</p>
                <p className="mt-1 text-sm">Nagroda: {event.reward}</p>
                <button
                  type="button"
                  className="btn-danger mt-3"
                  onClick={async () => {
                    try {
                      await apiDelete(`/events/${event.id}`);
                      await query.reload();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Nie udało się usunąć eventu");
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
      <ForestCard title="Nowy event">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tytuł" required />
          <textarea className="field min-h-24" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Opis" required />
          <input className="field" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
          <input className="field" value={reward} onChange={(e) => setReward(e.target.value)} placeholder="Nagroda" required />
          <input className="field" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Miejsce" />
          {error && <p className="text-sm text-[#e0a0a0]">{error}</p>}
          <button type="submit" className="btn-accent">
            Utwórz
          </button>
        </form>
      </ForestCard>
    </div>
  );
}

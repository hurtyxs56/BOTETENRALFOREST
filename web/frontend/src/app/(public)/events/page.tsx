"use client";

import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { PageHeader } from "@/components/PageHeader";
import { formatDatePL } from "@/lib/format";
import { pickList } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import type { EventItem } from "@/lib/types";

export default function EventsPage() {
  const query = useQuery<{ events?: EventItem[] }>("/events");
  const events = pickList<EventItem>(query.data, ["events"]);

  return (
    <div className="space-y-6">
      <PageHeader kicker="Kalendarz" title="Eventy" subtitle="Nadchodzące wydarzenia na serwerze i Discordzie." />
      <EmptyState loading={query.loading} error={query.error} empty={events.length === 0} emptyText="Brak zaplanowanych eventów.">
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((event) => (
            <ForestCard key={event.id} title={event.title}>
              <p className="text-sm text-forest-gold">{formatDatePL(event.startsAt)}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-forest-moss">{event.description}</p>
              <p className="mt-3 text-sm">Nagroda: {event.reward}</p>
              {event.location && <p className="text-sm text-forest-moss">Miejsce: {event.location}</p>}
            </ForestCard>
          ))}
        </div>
      </EmptyState>
    </div>
  );
}

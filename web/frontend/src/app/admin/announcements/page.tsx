"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiDelete, apiPost, pickList } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { Announcement } from "@/lib/types";

export default function AdminAnnouncementsPage() {
  const query = useQuery<{ announcements?: Announcement[] }>("/announcements?scope=all");
  const items = pickList<Announcement>(query.data, ["announcements"]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [publishWeb, setPublishWeb] = useState(true);
  const [publishDiscord, setPublishDiscord] = useState(false);
  const [publishMinecraft, setPublishMinecraft] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    try {
      await apiPost("/announcements", { title, content, ctaLabel, ctaUrl, publishWeb, publishDiscord, publishMinecraft });
      setTitle("");
      setContent("");
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się opublikować ogłoszenia");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ForestCard title="Ogłoszenia">
        <EmptyState loading={query.loading} error={query.error} empty={items.length === 0} emptyText="Brak ogłoszeń.">
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id} className="rounded-lg border border-forest-border p-3">
                <p className="font-medium">{item.title}</p>
                <p className="mt-1 text-sm text-forest-moss">{item.content}</p>
                <p className="mt-1 text-xs text-forest-muted">{formatDatePL(item.createdAt)}</p>
                <button
                  type="button"
                  className="btn-danger mt-3"
                  onClick={async () => {
                    try {
                      await apiDelete(`/announcements/${item.id}`);
                      await query.reload();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Nie udało się usunąć ogłoszenia");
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
      <ForestCard title="Nowe ogłoszenie">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tytuł" required />
          <textarea className="field min-h-28" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Treść" required />
          <input className="field" value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} placeholder="Etykieta przycisku" />
          <input className="field" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} placeholder="URL przycisku" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={publishWeb} onChange={(e) => setPublishWeb(e.target.checked)} /> WEB
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={publishDiscord} onChange={(e) => setPublishDiscord(e.target.checked)} /> DISCORD
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={publishMinecraft} onChange={(e) => setPublishMinecraft(e.target.checked)} /> MINECRAFT
          </label>
          {error && <p className="text-sm text-[#e0a0a0]">{error}</p>}
          <button type="submit" className="btn-accent">
            Publikuj
          </button>
        </form>
      </ForestCard>
    </div>
  );
}

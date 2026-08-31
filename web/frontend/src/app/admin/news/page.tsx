"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiDelete, apiPost, pickList } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { NewsItem } from "@/lib/types";

export default function AdminNewsPage() {
  const query = useQuery<{ news?: NewsItem[] }>("/news?scope=all");
  const items = pickList<NewsItem>(query.data, ["news", "items"]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [published, setPublished] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    try {
      await apiPost("/news", { title, content, imageUrl: imageUrl || null, published });
      setTitle("");
      setContent("");
      setImageUrl("");
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się dodać aktualności");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ForestCard title="Aktualności">
        <EmptyState loading={query.loading} error={query.error} empty={items.length === 0} emptyText="Brak aktualności.">
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id} className="rounded-lg border border-forest-border p-3">
                <p className="font-medium">{item.title}</p>
                <p className="text-xs text-forest-moss">{formatDatePL(item.createdAt)}</p>
                <button
                  type="button"
                  className="btn-danger mt-3"
                  onClick={async () => {
                    try {
                      await apiDelete(`/news/${item.id}`);
                      await query.reload();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Nie udało się usunąć aktualności");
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
      <ForestCard title="Nowa aktualność">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tytuł" required />
          <textarea className="field min-h-32" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Treść" required />
          <input className="field" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="URL zdjęcia" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Publikuj od razu
          </label>
          {error && <p className="text-sm text-[#e0a0a0]">{error}</p>}
          <button type="submit" className="btn-accent">
            Dodaj
          </button>
        </form>
      </ForestCard>
    </div>
  );
}

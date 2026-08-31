"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiGet, pickList, pickObject } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import type { NewsItem } from "@/lib/types";

export default function NewsItemPage() {
  const params = useParams<{ id: string }>();
  const [item, setItem] = useState<NewsItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        try {
          const direct = await apiGet<unknown>(`/news/${params.id}`);
          const found = pickObject<NewsItem>(direct, ["news", "item"]);
          if (found && "id" in found) {
            if (!cancelled) setItem(found);
            return;
          }
        } catch {
          /* lista jest źródłem prawdy, jeśli brak GET /news/:id */
        }
        const list = await apiGet<unknown>("/news");
        const items = pickList<NewsItem>(list, ["news", "items"]);
        const found = items.find((row) => row.id === params.id) || null;
        if (!cancelled) {
          setItem(found);
          if (!found) setError("Nie znaleziono aktualności.");
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Nie udało się pobrać aktualności");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  return (
    <div className="space-y-4">
      <Link href="/news" className="text-sm text-forest-gold">
        ← Aktualności
      </Link>
      <EmptyState loading={loading} error={error} empty={!item} emptyText="Nie znaleziono aktualności.">
        {item && (
          <ForestCard>
            {item.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.imageUrl} alt="" className="mb-5 max-h-80 w-full rounded-lg object-cover" />
            )}
            <h1 className="font-serif text-3xl">{item.title}</h1>
            <p className="mt-2 text-sm text-forest-moss">
              {item.author?.discordName || "Administracja"} · {formatDatePL(item.createdAt)}
            </p>
            <div className="mt-6 whitespace-pre-wrap text-sm leading-7 text-forest-text">{item.content}</div>
          </ForestCard>
        )}
      </EmptyState>
    </div>
  );
}

"use client";

import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { PageHeader } from "@/components/PageHeader";
import { formatDatePL } from "@/lib/format";
import { pickList } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import type { NewsItem } from "@/lib/types";

export default function NewsListPage() {
  const query = useQuery<{ news?: NewsItem[] }>("/news");
  const items = pickList<NewsItem>(query.data, ["news", "items"]);

  return (
    <div className="space-y-6">
      <PageHeader kicker="Wieści" title="Aktualności" subtitle="Ogłoszenia administracji i zmiany na serwerze." />
      <EmptyState loading={query.loading} error={query.error} empty={items.length === 0} emptyText="Brak aktualności.">
        <div className="space-y-4">
          {items.map((item) => (
            <ForestCard key={item.id}>
              <Link href={`/news/${item.id}`} className="block">
                <h2 className="font-serif text-2xl hover:text-forest-gold">{item.title}</h2>
                <p className="mt-1 text-xs text-forest-moss">
                  {item.author?.discordName || "Administracja"} · {formatDatePL(item.createdAt)}
                </p>
                <p className="mt-3 line-clamp-3 text-sm text-forest-moss">{item.content}</p>
              </Link>
            </ForestCard>
          ))}
        </div>
      </EmptyState>
    </div>
  );
}

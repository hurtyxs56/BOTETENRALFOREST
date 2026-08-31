"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { pickObject } from "@/lib/api";
import { formatDatePL, formatMoney, formatPlaytime, kdr, skinUrl } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { MinecraftPlayer } from "@/lib/types";

export default function PlayerProfilePage() {
  const params = useParams<{ nick: string }>();
  const nick = decodeURIComponent(params.nick || "");
  const query = useQuery<unknown>(nick ? `/players/nick/${encodeURIComponent(nick)}` : null);
  const player = pickObject<MinecraftPlayer>(query.data, ["player"]);

  return (
    <div className="space-y-4">
      <Link href="/players" className="text-sm text-forest-gold">
        ← Gracze
      </Link>
      <EmptyState loading={query.loading} error={query.error} empty={!player} emptyText="Gracz nie istnieje.">
        {player && (
          <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <ForestCard>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={skinUrl(player.nick, 128)}
                alt={player.nick}
                className="mx-auto h-28 w-28 rounded-2xl ring-1 ring-white/10 shadow-glow"
              />
              <h1 className="mt-4 text-center font-serif text-3xl tracking-tight">{player.nick}</h1>
              <div className="mt-2 flex justify-center">
                <StatusBadge online={player.online} />
              </div>
              <p className="mt-3 text-center text-sm font-semibold tracking-[0.18em] text-forest-gold">{player.rank}</p>
              <p className="mt-2 break-all text-center text-[11px] text-forest-muted">{player.uuid}</p>
            </ForestCard>
            <div className="grid gap-4 md:grid-cols-2">
              <ForestCard title="Czas gry">
                <p className="stat-value">{formatPlaytime(player.playtimeMs)}</p>
              </ForestCard>
              <ForestCard title="Walka">
                <p className="stat-value">
                  {player.kills}
                  <span className="ml-2 font-sans text-sm text-forest-moss">kills</span>
                </p>
                <p className="mt-2 text-sm text-forest-moss">
                  {player.deaths} śmierci · K/D {kdr(player.kills, player.deaths)}
                </p>
              </ForestCard>
              <ForestCard title="Ekonomia">
                <p className="stat-value text-forest-gold">{formatMoney(player.balance)}</p>
              </ForestCard>
              <ForestCard title="Osiągnięcia">
                <p className="stat-value">{player.achievements}</p>
              </ForestCard>
              <ForestCard title="Pierwsze wejście">{formatDatePL(player.firstJoin)}</ForestCard>
              <ForestCard title="Ostatnia aktywność">{formatDatePL(player.lastJoin)}</ForestCard>
            </div>
          </div>
        )}
      </EmptyState>
    </div>
  );
}

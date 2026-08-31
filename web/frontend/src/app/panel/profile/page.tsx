"use client";

import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { pickObject } from "@/lib/api";
import { discordAvatarUrl, roleLabel, useAuth } from "@/lib/auth";
import { formatDatePL, formatPlaytime } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { AccountLink, MinecraftPlayer } from "@/lib/types";

export default function PanelProfilePage() {
  const { user } = useAuth();
  const link = useQuery<{ link?: AccountLink | null }>("/link/status");
  const account = pickObject<AccountLink>(link.data, ["link"]) || user?.link || null;
  const player = (account?.player || null) as MinecraftPlayer | null;
  const avatar = user ? discordAvatarUrl(user) : null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ForestCard title="Discord">
        <div className="flex items-center gap-3">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="h-14 w-14 rounded-full" />
          ) : (
            <span className="grid h-14 w-14 place-items-center rounded-full bg-[#0c120e]">{user?.discordName.slice(0, 1)}</span>
          )}
          <div>
            <p className="font-serif text-xl">{user?.discordName}</p>
            <p className="text-sm text-forest-moss">{roleLabel(user?.role)}</p>
            <p className="text-xs text-forest-muted">{user?.email || "Brak adresu e-mail"}</p>
          </div>
        </div>
      </ForestCard>
      <ForestCard title="Minecraft">
        {link.error && <p className="text-sm text-[#e0a0a0]">{link.error}</p>}
        {player ? (
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-medium">{player.nick}</span>
              <StatusBadge online={player.online} />
            </div>
            <p className="text-forest-gold">{player.rank}</p>
            <p className="break-all text-forest-moss">{player.uuid}</p>
            <p>Czas gry: {formatPlaytime(player.playtimeMs)}</p>
            <p>Pierwsze wejście: {formatDatePL(player.firstJoin)}</p>
            <p>Ostatnia aktywność: {formatDatePL(player.lastJoin)}</p>
          </div>
        ) : (
          <p className="text-sm text-forest-moss">Konto Minecraft nie jest jeszcze połączone.</p>
        )}
      </ForestCard>
    </div>
  );
}

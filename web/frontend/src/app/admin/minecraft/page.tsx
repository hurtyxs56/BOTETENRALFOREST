"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { apiDelete, apiPost, pickList } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import type { MinecraftPlayer } from "@/lib/types";

export default function AdminMinecraftPage() {
  const online = useQuery<{ players?: MinecraftPlayer[] }>("/players/online");
  const whitelist = useQuery<{ players?: Array<{ nick: string }> | string[] }>("/minecraft/whitelist");
  const players = pickList<MinecraftPlayer>(online.data, ["players"]);
  const listed = pickList<{ nick: string } | string>(whitelist.data, ["players", "whitelist"]).map((row) =>
    typeof row === "string" ? row : row.nick
  );
  const [nick, setNick] = useState("");
  const [reason, setReason] = useState("Decyzja administracji");
  const [target, setTarget] = useState("");
  const [whiteNick, setWhiteNick] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function action(path: string, body: Record<string, unknown>) {
    setMessage(null);
    try {
      await apiPost(path, body);
      setMessage("Akcja wykonana.");
      await online.reload();
      await whitelist.reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Akcja nie powiodła się");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ForestCard title="Akcje gracza">
        <div className="space-y-3">
          <input className="field" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="Nick" />
          <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Powód" />
          <input className="field" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Cel teleportu (nick lub x y z)" />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" onClick={() => void action("/minecraft/kick", { nick, reason })}>
              KICK
            </button>
            <button type="button" className="btn-danger" onClick={() => void action("/minecraft/ban", { nick, reason })}>
              BAN
            </button>
            <button type="button" className="btn-ghost" onClick={() => void action("/minecraft/mute", { nick, reason })}>
              MUTE
            </button>
            <button type="button" className="btn-accent" onClick={() => void action("/minecraft/unban", { nick })}>
              UNBAN
            </button>
            <button type="button" className="btn-gold" onClick={() => void action("/minecraft/teleport", { nick, target })}>
              TELEPORT
            </button>
          </div>
          {message && <p className="text-sm text-forest-gold">{message}</p>}
        </div>
      </ForestCard>
      <ForestCard title="Gracze online">
        <EmptyState loading={online.loading} error={online.error} empty={players.length === 0} emptyText="Nikt nie jest online.">
          <ul className="space-y-2 text-sm">
            {players.map((player) => (
              <li key={player.uuid || player.nick} className="flex items-center justify-between">
                <button type="button" className="text-left hover:text-forest-gold" onClick={() => setNick(player.nick)}>
                  {player.nick} <span className="text-forest-moss">{player.rank}</span>
                </button>
                <StatusBadge online />
              </li>
            ))}
          </ul>
        </EmptyState>
      </ForestCard>
      <ForestCard title="Whitelist" className="lg:col-span-2">
        <form
          className="mb-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void action("/minecraft/whitelist", { nick: whiteNick }).then(() => setWhiteNick(""));
          }}
        >
          <input className="field" value={whiteNick} onChange={(e) => setWhiteNick(e.target.value)} placeholder="Dodaj gracza" />
          <button type="submit" className="btn-accent">
            + DODAJ GRACZA
          </button>
        </form>
        <EmptyState loading={whitelist.loading} error={whitelist.error} empty={listed.length === 0} emptyText="Whitelist jest pusta.">
          <ul className="space-y-2 text-sm">
            {listed.map((name) => (
              <li key={name} className="flex items-center justify-between rounded-lg border border-forest-border px-3 py-2">
                <span>
                  {name} <span className="text-forest-accent">✓</span>
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={async () => {
                    try {
                      await apiDelete(`/minecraft/whitelist/${encodeURIComponent(name)}`);
                      await whitelist.reload();
                    } catch (err) {
                      setMessage(err instanceof Error ? err.message : "Nie udało się usunąć z whitelist");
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
    </div>
  );
}

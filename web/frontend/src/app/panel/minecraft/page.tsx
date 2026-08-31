"use client";

import { useState } from "react";
import { ForestCard } from "@/components/ForestCard";
import { StatusBadge } from "@/components/StatusBadge";
import { apiPost, pickObject } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { AccountLink, MinecraftPlayer } from "@/lib/types";

export default function PanelMinecraftPage() {
  const { refresh } = useAuth();
  const link = useQuery<{ link?: AccountLink | null }>("/link/status");
  const account = pickObject<AccountLink>(link.data, ["link"]);
  const player = (account?.player || null) as MinecraftPlayer | null;
  const [nick, setNick] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [instruction, setInstruction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function connect() {
    setBusy(true);
    setError(null);
    try {
      const res = await apiPost<{ code: string; instruction?: string }>("/link/request", { nick: nick.trim() });
      setCode(res.code);
      setInstruction(res.instruction || `Wpisz na serwerze: /link ${res.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się wygenerować kodu");
    } finally {
      setBusy(false);
    }
  }

  async function unlink() {
    setBusy(true);
    setError(null);
    try {
      await apiPost("/link/unlink");
      setCode(null);
      await link.reload();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się rozłączyć konta");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ForestCard title="Połącz konto">
        {player ? (
          <div className="space-y-3 text-sm">
            <p>
              Połączono z <strong>{player.nick}</strong>
            </p>
            <StatusBadge online={player.online} />
            <p className="break-all text-forest-moss">{player.uuid}</p>
            <p>Ranga: {player.rank}</p>
            <p>Ostatnie wejście: {formatDatePL(player.lastJoin)}</p>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => void unlink()}>
              Rozłącz konto
            </button>
          </div>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void connect();
            }}
          >
            <label className="block">
              <span className="label">Nick Minecraft</span>
              <input className="field" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} required />
            </label>
            <button type="submit" className="btn-accent" disabled={busy}>
              POŁĄCZ
            </button>
          </form>
        )}
        {error && <p className="mt-3 text-sm text-[#e0a0a0]">{error}</p>}
        {link.error && <p className="mt-3 text-sm text-[#e0a0a0]">{link.error}</p>}
      </ForestCard>
      <ForestCard title="Kod powiązania">
        {code ? (
          <div>
            <p className="font-mono text-3xl tracking-[0.2em] text-forest-gold">/link {code}</p>
            <p className="mt-3 text-sm text-forest-moss">{instruction}</p>
            <p className="mt-2 text-xs text-forest-muted">Kod wygasa po 15 minutach.</p>
          </div>
        ) : (
          <p className="text-sm text-forest-moss">Po kliknięciu POŁĄCZ pojawi się kod do wpisania na serwerze.</p>
        )}
      </ForestCard>
    </div>
  );
}

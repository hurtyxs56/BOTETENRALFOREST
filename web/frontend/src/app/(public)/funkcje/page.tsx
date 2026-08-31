"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Bot,
  Gift,
  Headphones,
  Link2,
  Shield,
  SlidersHorizontal,
  Ticket
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { apiPost, apiPut } from "@/lib/api";
import { DISCORD_LOGIN_URL, isStaff, useAuth } from "@/lib/auth";
import { useQuery } from "@/lib/useQuery";

const AUTOMOD_LABELS: Record<string, string> = {
  spam: "Spam",
  flood: "Flood",
  ads: "Reklamy",
  discordInvites: "Zaproszenia Discord",
  links: "Linki",
  caps: "CAPS",
  badWords: "Wulgaryzmy",
  mentionSpam: "Spam pingów"
};

type FeaturesPayload = {
  automod?: Record<string, boolean | number | string[]>;
  automodOn?: string[];
  bridgeOnline?: boolean;
  playerCount?: number;
  ticketsOpen?: number;
  giveawaysActive?: number;
  eventsUpcoming?: number;
  music?: { playing?: boolean; paused?: boolean; track?: string | null; volume?: number };
};

function canAutomod(role?: string | null) {
  return role === "OWNER" || role === "ADMIN" || role === "MODERATOR";
}

function canMusic(role?: string | null) {
  return role === "OWNER" || role === "ADMIN" || role === "MODERATOR" || role === "HELPER";
}

export default function FeaturesPage() {
  const { user } = useAuth();
  const query = useQuery<FeaturesPayload>("/bot/features");
  const data = query.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ticketTitle, setTicketTitle] = useState("");
  const [ticketBody, setTicketBody] = useState("");
  const [track, setTrack] = useState("");

  const automod = (data?.automod || {
    spam: true,
    flood: true,
    ads: true,
    discordInvites: true,
    links: true,
    caps: true,
    badWords: true,
    mentionSpam: true
  }) as Record<string, boolean | number | string[]>;
  const filters = useMemo(
    () => Object.keys(AUTOMOD_LABELS).map((key) => ({ key, on: Boolean(automod[key]) })),
    [automod]
  );

  async function toggleFilter(key: string, on: boolean) {
    setBusy(key);
    setNotice(null);
    try {
      await apiPut("/settings/automod", { [key]: !on });
      await query.reload();
      setNotice(`AutoMod: ${AUTOMOD_LABELS[key]} ${on ? "wyłączony" : "włączony"}. Bot stosuje zmianę bez restartu.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Nie udało się zapisać AutoMod");
    } finally {
      setBusy(null);
    }
  }

  async function createTicket() {
    setBusy("ticket");
    setNotice(null);
    try {
      await apiPost("/tickets", { title: ticketTitle, category: "ogolne", content: ticketBody });
      setTicketTitle("");
      setTicketBody("");
      await query.reload();
      setNotice("Ticket został otwarty. Zobaczysz go w panelu i na Discordzie.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Nie udało się otworzyć ticketu");
    } finally {
      setBusy(null);
    }
  }

  async function musicAction(path: string, body?: unknown) {
    setBusy(path);
    setNotice(null);
    try {
      await apiPost(path, body);
      await query.reload();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Muzyka niedostępna");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Live"
        title="Funkcje bota"
        subtitle="Status na żywo z API. Staff przełącza AutoMod i muzykę tutaj — bot odbiera zmianę bez restartu."
      />

      {query.error && (
        <p className="rounded-xl border border-forest-border px-4 py-3 text-sm text-forest-moss">
          API chwilowo niedostępne ({query.error}). Formularze i przełączniki zapiszą się, gdy backend wstanie.
        </p>
      )}

      {notice && (
        <p className="rounded-xl border border-forest-border bg-forest-card px-4 py-3 text-sm text-forest-gold">{notice}</p>
      )}

      <EmptyState loading={query.loading && !query.data} error={null}>
        <div className="stat-grid">
          <ForestCard title="Most Minecraft">
            <StatusBadge online={Boolean(data?.bridgeOnline)} />
            <p className="mt-3 text-sm text-forest-moss">{data?.playerCount ?? 0} graczy online</p>
          </ForestCard>
          <ForestCard title="Tickety">
            <p className="stat-value">{data?.ticketsOpen ?? 0}</p>
            <p className="mt-1 text-sm text-forest-moss">otwarte</p>
          </ForestCard>
          <ForestCard title="Giveawaye">
            <p className="stat-value">{data?.giveawaysActive ?? 0}</p>
            <p className="mt-1 text-sm text-forest-moss">aktywne</p>
          </ForestCard>
          <ForestCard title="Muzyka">
            <StatusBadge
              online={Boolean(data?.music?.playing)}
              label={data?.music?.paused ? "PAUZA" : data?.music?.playing ? "GRA" : "STOP"}
              tone={data?.music?.paused ? "warn" : data?.music?.playing ? "ok" : "neutral"}
            />
            <p className="mt-3 truncate text-sm text-forest-moss">{data?.music?.track || "Brak utworu"}</p>
          </ForestCard>
        </div>
      </EmptyState>

      <div className="feature-grid">
        <ForestCard>
          <div className="feature-icon">
            <Shield className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">AutoMod</h2>
          <p className="mt-2 text-sm text-forest-moss">Filtry czatu Discord. Zmiana z panelu działa od razu.</p>
          <div className="mt-4 space-y-2">
            {filters.map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-3 rounded-xl border border-forest-border px-3 py-2">
                <span className="text-sm">{AUTOMOD_LABELS[item.key]}</span>
                <button
                  type="button"
                  className="switch"
                  aria-checked={item.on}
                  disabled={!canAutomod(user?.role) || busy === item.key}
                  onClick={() => void toggleFilter(item.key, item.on)}
                  title={canAutomod(user?.role) ? "Przełącz" : "Zaloguj się jako staff, aby edytować"}
                />
              </div>
            ))}
          </div>
          {!user && (
            <a href={DISCORD_LOGIN_URL} className="btn-ghost mt-4 w-full">
              Zaloguj, aby edytować
            </a>
          )}
          <Link href="/komendy?q=clear" className="mt-3 inline-block text-sm text-forest-gold">
            Komendy moderacji →
          </Link>
        </ForestCard>

        <ForestCard>
          <div className="feature-icon">
            <Ticket className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">Tickety</h2>
          <p className="mt-2 text-sm text-forest-moss">
            {data?.ticketsOpen ?? 0} otwartych. Ten sam wątek na Discordzie i w WWW.
          </p>
          {user ? (
            <form
              className="mt-4 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void createTicket();
              }}
            >
              <input className="field" placeholder="Tytuł" value={ticketTitle} onChange={(e) => setTicketTitle(e.target.value)} />
              <textarea className="field min-h-24" placeholder="Opis zgłoszenia" value={ticketBody} onChange={(e) => setTicketBody(e.target.value)} />
              <button type="submit" className="btn-accent w-full" disabled={busy === "ticket"}>
                Otwórz ticket
              </button>
            </form>
          ) : (
            <a href={DISCORD_LOGIN_URL} className="btn-accent mt-4 w-full">
              Zaloguj, aby otworzyć ticket
            </a>
          )}
          <Link href="/komendy?q=ticket" className="mt-3 inline-block text-sm text-forest-gold">
            /ticket create →
          </Link>
        </ForestCard>

        <ForestCard>
          <div className="feature-icon">
            <Headphones className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">Muzyka</h2>
          <p className="mt-2 text-sm text-forest-moss">Kolejka Lavalink. Sterowanie z WWW albo <span className="cmd">/music</span>.</p>
          {canMusic(user?.role) ? (
            <form
              className="mt-4 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void musicAction("/music/play", { track });
              }}
            >
              <input className="field" placeholder="Tytuł lub URL" value={track} onChange={(e) => setTrack(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="btn-accent" disabled={busy !== null}>
                  Play
                </button>
                <button type="button" className="btn-ghost" onClick={() => void musicAction("/music/pause")}>
                  Pauza
                </button>
                <button type="button" className="btn-ghost" onClick={() => void musicAction("/music/skip")}>
                  Skip
                </button>
                <button type="button" className="btn-ghost" onClick={() => void musicAction("/music/stop")}>
                  Stop
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-4 text-sm text-forest-moss">Odtwarzanie z WWW wymaga roli Helper lub wyższej.</p>
          )}
          <Link href="/komendy?q=music" className="mt-3 inline-block text-sm text-forest-gold">
            Komendy /music →
          </Link>
        </ForestCard>

        <ForestCard>
          <div className="feature-icon">
            <Gift className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">Giveaway i eventy</h2>
          <p className="mt-2 text-sm text-forest-moss">
            {data?.giveawaysActive ?? 0} aktywnych konkursów · {data?.eventsUpcoming ?? 0} nadchodzących eventów.
          </p>
          <Link href={isStaff(user?.role) ? "/admin/giveaways" : "/login"} className="btn-ghost mt-4 w-full">
            Zarządzaj w panelu
          </Link>
        </ForestCard>

        <ForestCard>
          <div className="feature-icon">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">Panel edycji</h2>
          <p className="mt-2 text-sm text-forest-moss">Role, kanały, powitania, logi i uprawnienia — bez ruszania plików .env.</p>
          <Link href={user ? (isStaff(user.role) ? "/admin" : "/panel") : "/login"} className="btn-accent mt-4 w-full">
            <Bot className="h-4 w-4" />
            Otwórz dashboard
          </Link>
        </ForestCard>

        <ForestCard>
          <div className="feature-icon">
            <Link2 className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">Most Minecraft</h2>
          <p className="mt-2 text-sm text-forest-moss">
            {data?.bridgeOnline ? "Plugin podłączony." : "Most offline — bot i panel działają bez niego."} Łączenie kont: kod z panelu, potem <span className="cmd">/link</span> w grze.
          </p>
          <Link href="/komendy?group=Minecraft" className="mt-3 inline-block text-sm text-forest-gold">
            Komendy mostu →
          </Link>
        </ForestCard>
      </div>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Copy, Check } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { PageHeader } from "@/components/PageHeader";
import { pickList } from "@/lib/api";
import { BOT_COMMANDS, type BotCommand } from "@/lib/bot-catalog";
import { useQuery } from "@/lib/useQuery";

function CommandsInner() {
  const params = useSearchParams();
  const initialQ = params.get("q") || "";
  const initialGroup = params.get("group") || "Wszystkie";
  const query = useQuery<{ commands?: BotCommand[]; groups?: string[] }>("/bot/commands");
  const fromApi = pickList<BotCommand>(query.data, ["commands"]);
  const commands = fromApi.length > 0 ? fromApi : BOT_COMMANDS;
  const groups = ["Wszystkie", ...[...new Set(commands.map((c) => c.group))]];
  const [q, setQ] = useState(initialQ);
  const [group, setGroup] = useState(initialGroup);
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return commands.filter((cmd) => {
      if (group !== "Wszystkie" && cmd.group !== group) return false;
      if (!needle) return true;
      return (
        cmd.name.includes(needle) ||
        cmd.usage.toLowerCase().includes(needle) ||
        cmd.description.toLowerCase().includes(needle) ||
        cmd.group.toLowerCase().includes(needle)
      );
    });
  }, [commands, q, group]);

  async function copyUsage(usage: string) {
    await navigator.clipboard.writeText(usage);
    setCopied(usage);
    setTimeout(() => setCopied(null), 1600);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Slash commands"
        title="Komendy bota"
        subtitle="Katalog z API — te same komendy, które bot rejestruje na Discordzie. Szukaj, rozwijaj i kopiuj użycie."
      />

      <div className="flex flex-col gap-3 md:flex-row">
        <input
          className="field"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Szukaj: ticket, ban, music…"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {groups.map((item) => (
          <button key={item} type="button" className={item === group ? "btn-accent" : "btn-ghost"} onClick={() => setGroup(item)}>
            {item}
          </button>
        ))}
      </div>

      <ForestCard>
        <EmptyState loading={false} error={null} empty={filtered.length === 0} emptyText="Brak komend dla tego filtra.">
          <p className="mb-2 text-xs uppercase tracking-[0.16em] text-forest-moss">
            {filtered.length} / {commands.length}
          </p>
          <div>
            {filtered.map((cmd) => {
              const expanded = open === cmd.name;
              return (
                <article key={cmd.name} className="cmd-row">
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(expanded ? null : cmd.name)}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="cmd">{cmd.usage}</span>
                      <span className="text-[11px] uppercase tracking-wide text-forest-muted">{cmd.group}</span>
                    </div>
                    <p className="mt-1 text-sm text-forest-moss">{cmd.description}</p>
                    {expanded && (
                      <div className="mt-3 space-y-1 text-sm text-forest-moss">
                        <p>
                          Uprawnienie: <span className="text-forest-text">{cmd.permission}</span>
                        </p>
                        {cmd.options.length > 0 && (
                          <p>
                            Opcje:{" "}
                            {cmd.options.map((opt) => (
                              <span key={opt} className="cmd mr-1">
                                {opt}
                              </span>
                            ))}
                          </p>
                        )}
                        <p>Na Discordzie wpisz <span className="cmd">{cmd.usage.split(" ")[0]}</span> i wybierz podkomendę z listy.</p>
                      </div>
                    )}
                  </button>
                  <button type="button" className="btn-ghost !px-3" onClick={() => void copyUsage(cmd.usage.split(" ")[0])}>
                    {copied === cmd.usage.split(" ")[0] ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    Kopiuj
                  </button>
                </article>
              );
            })}
          </div>
        </EmptyState>
      </ForestCard>
    </div>
  );
}

export default function CommandsPage() {
  return (
    <Suspense>
      <CommandsInner />
    </Suspense>
  );
}

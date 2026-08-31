"use client";

import { useEffect, useMemo, useState } from "react";
import { ForestCard } from "@/components/ForestCard";
import { apiGet, apiPut } from "@/lib/api";

const SECTIONS = [
  "Discord",
  "Minecraft",
  "Database",
  "API",
  "AutoMod",
  "Logs",
  "Tickets",
  "Welcomes",
  "Roles",
  "Channels",
  "Status",
  "Shop",
  "Economy"
] as const;

const SECRET_HINTS = ["TOKEN", "SECRET", "PASSWORD", "API_KEY", "DATABASE_URL", "RCON", "BRIDGE"];

function isSecretKey(key: string) {
  const upper = key.toUpperCase();
  return SECRET_HINTS.some((hint) => upper.includes(hint));
}

function isRedacted(value: unknown) {
  return value === "[REDACTED]" || value === "[ukryte]";
}

function normalizeSettings(data: unknown): Record<string, unknown> {
  if (!data || typeof data !== "object") return {};
  const rec = data as Record<string, unknown>;
  if (Array.isArray(rec.settings)) {
    const out: Record<string, unknown> = {};
    for (const row of rec.settings as Array<{ key: string; value: unknown }>) {
      out[row.key] = row.value;
    }
    return out;
  }
  if (rec.settings && typeof rec.settings === "object" && !Array.isArray(rec.settings)) {
    return rec.settings as Record<string, unknown>;
  }
  return rec;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function displayValue(key: string, value: unknown): string {
  if (isSecretKey(key) || isRedacted(value)) return "[ukryte]";
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function sectionKeys(all: Record<string, unknown>, section: string): string[] {
  const nested = asRecord(all[section] ?? all[section.toLowerCase()]);
  if (Object.keys(nested).length) return Object.keys(nested);
  const prefix = section.toLowerCase();
  return Object.keys(all).filter((key) => key.toLowerCase().startsWith(prefix) || key.toLowerCase().includes(prefix));
}

export default function AdminSettingsPage() {
  const [raw, setRaw] = useState<Record<string, unknown>>({});
  const [draft, setDraft] = useState<Record<string, Record<string, string>>>({});
  const [section, setSection] = useState<(typeof SECTIONS)[number]>("Discord");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiGet<unknown>("/settings")
      .then((data) => {
        const normalized = normalizeSettings(data);
        setRaw(normalized);
        const next: Record<string, Record<string, string>> = {};
        for (const name of SECTIONS) {
          const keys = sectionKeys(normalized, name);
          next[name] = {};
          const nested = asRecord(normalized[name] ?? normalized[name.toLowerCase()]);
          const source = Object.keys(nested).length ? nested : normalized;
          for (const key of keys) {
            next[name][key] = displayValue(key, source[key]);
          }
        }
        setDraft(next);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Nie udało się pobrać ustawień"))
      .finally(() => setLoading(false));
  }, []);

  const fields = useMemo(() => Object.entries(draft[section] || {}), [draft, section]);

  async function save() {
    setError(null);
    setSaved(false);
    const payload: Record<string, unknown> = {};
    for (const [name, values] of Object.entries(draft)) {
      const nested: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(values)) {
        if (isSecretKey(key) || value === "[ukryte]") continue;
        nested[key] = value;
      }
      if (Object.keys(nested).length) payload[name.toLowerCase()] = nested;
    }
    try {
      await apiPut("/settings", payload);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się zapisać ustawień");
    }
  }

  if (loading) return <p className="text-sm text-forest-moss">Ładowanie konfiguracji…</p>;

  return (
    <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
      <ForestCard title="Sekcje">
        <div className="space-y-1">
          {SECTIONS.map((name) => (
            <button
              key={name}
              type="button"
              className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${section === name ? "bg-forest-accent/15" : "hover:bg-white/5"}`}
              onClick={() => setSection(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </ForestCard>
      <ForestCard
        title={section}
        action={
          <button type="button" className="btn-accent" onClick={() => void save()}>
            Zapisz
          </button>
        }
      >
        {error && <p className="mb-3 text-sm text-[#e0a0a0]">{error}</p>}
        {saved && <p className="mb-3 text-sm text-forest-gold">Zapisano konfigurację.</p>}
        {fields.length === 0 ? (
          <p className="text-sm text-forest-moss">API nie zwróciło pól dla tej sekcji.</p>
        ) : (
          <div className="space-y-3">
            {fields.map(([key, value]) => {
              const hidden = isSecretKey(key) || value === "[ukryte]";
              return (
                <label key={key} className="block">
                  <span className="label">{key}</span>
                  {hidden ? (
                    <input className="field" value="[ukryte]" readOnly />
                  ) : value.includes("\n") || value.startsWith("{") || value.startsWith("[") ? (
                    <textarea
                      className="field min-h-28 font-mono text-xs"
                      value={value}
                      onChange={(e) => setDraft((prev) => ({ ...prev, [section]: { ...prev[section], [key]: e.target.value } }))}
                    />
                  ) : (
                    <input
                      className="field"
                      value={value}
                      onChange={(e) => setDraft((prev) => ({ ...prev, [section]: { ...prev[section], [key]: e.target.value } }))}
                    />
                  )}
                </label>
              );
            })}
          </div>
        )}
        {Object.keys(raw).length === 0 && !error && <p className="mt-3 text-sm text-forest-moss">Pusta konfiguracja.</p>}
      </ForestCard>
    </div>
  );
}

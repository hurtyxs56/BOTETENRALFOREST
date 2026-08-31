"use client";

import { useEffect, useState } from "react";
import { ForestCard } from "@/components/ForestCard";
import { apiGet, apiPut, pickObject } from "@/lib/api";
import { AUTOMOD_DEFAULTS, type AutomodSettings } from "@/lib/types";

const TOGGLES: Array<{ key: "spam" | "flood" | "ads" | "discordInvites" | "links" | "caps" | "badWords" | "mentionSpam"; label: string }> = [
  { key: "spam", label: "Spam" },
  { key: "flood", label: "Flood" },
  { key: "ads", label: "Reklamy" },
  { key: "discordInvites", label: "Discord Invites" },
  { key: "links", label: "Linki" },
  { key: "caps", label: "CAPS" },
  { key: "badWords", label: "Wulgaryzmy" },
  { key: "mentionSpam", label: "Mention Spam" }
];

export default function AdminAutomodPage() {
  const [settings, setSettings] = useState<AutomodSettings>(AUTOMOD_DEFAULTS);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiGet<unknown>("/settings/automod")
      .then((data) => {
        const value = pickObject<AutomodSettings>(data, ["automod", "settings"]) || (data as AutomodSettings);
        setSettings({
          ...AUTOMOD_DEFAULTS,
          ...value,
          exemptRoleIds: value.exemptRoleIds || [],
          roleCatalog: value.roleCatalog || []
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Nie udało się pobrać AutoMod"))
      .finally(() => setLoading(false));
  }, []);

  function toggleExempt(id: string) {
    setSettings((prev) => {
      const has = prev.exemptRoleIds.includes(id);
      return {
        ...prev,
        exemptRoleIds: has ? prev.exemptRoleIds.filter((roleId) => roleId !== id) : [...prev.exemptRoleIds, id]
      };
    });
  }

  async function save() {
    setError(null);
    setSaved(false);
    try {
      await apiPut("/settings/automod", settings);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się zapisać AutoMod");
    }
  }

  if (loading) return <p className="text-sm text-forest-moss">Ładowanie…</p>;

  return (
    <ForestCard title="AutoMod">
      <p className="mb-4 text-sm text-forest-moss">
        Wulgaryzmy i reszta filtrów działają na kanałach Discord. Zaznacz rangi, które <strong>nie</strong> dostają kary.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {TOGGLES.map((item) => (
          <label key={item.key} className="flex items-center justify-between rounded-lg border border-forest-border px-3 py-2 text-sm">
            <span>{item.label}</span>
            <button
              type="button"
              className={settings[item.key] ? "btn-accent px-3 py-1 text-xs" : "btn-ghost px-3 py-1 text-xs"}
              onClick={() => setSettings((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
            >
              {settings[item.key] ? "ON" : "OFF"}
            </button>
          </label>
        ))}
      </div>
      <div className="mt-5">
        <span className="label">Rangi bez kary (nie dostają wpierdolu)</span>
        {settings.roleCatalog.length ? (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {settings.roleCatalog.map((role) => {
              const on = settings.exemptRoleIds.includes(role.id);
              return (
                <button
                  key={role.id}
                  type="button"
                  className={on ? "btn-accent justify-between px-3 py-2 text-left text-sm" : "btn-ghost justify-between px-3 py-2 text-left text-sm"}
                  onClick={() => toggleExempt(role.id)}
                >
                  <span>{role.name}</span>
                  <span className="text-xs opacity-70">{on ? "immune" : "kara"}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mt-2 text-sm text-forest-moss">Brak listy rang. Odpal <span className="cmd">/setup</span> na Discordzie, potem odśwież tę stronę.</p>
        )}
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label>
          <span className="label">Lista słów</span>
          <textarea
            className="field min-h-24"
            value={(settings.badWordsList || []).join("\n")}
            onChange={(e) => setSettings((prev) => ({ ...prev, badWordsList: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) }))}
          />
        </label>
        <div className="space-y-3">
          <label>
            <span className="label">Max wzmianek</span>
            <input className="field" type="number" value={settings.maxMentions} onChange={(e) => setSettings((p) => ({ ...p, maxMentions: Number(e.target.value) }))} />
          </label>
          <label>
            <span className="label">Flood max</span>
            <input className="field" type="number" value={settings.floodMax} onChange={(e) => setSettings((p) => ({ ...p, floodMax: Number(e.target.value) }))} />
          </label>
          <label>
            <span className="label">Próg CAPS</span>
            <input className="field" type="number" step="0.05" value={settings.capsRatio} onChange={(e) => setSettings((p) => ({ ...p, capsRatio: Number(e.target.value) }))} />
          </label>
          <label>
            <span className="label">Timeout (sekundy, 0 = wyłączony)</span>
            <input className="field" type="number" value={settings.timeoutSeconds} onChange={(e) => setSettings((p) => ({ ...p, timeoutSeconds: Number(e.target.value) }))} />
          </label>
        </div>
      </div>
      {error && <p className="mt-3 text-sm text-[#e0a0a0]">{error}</p>}
      {saved && <p className="mt-3 text-sm text-forest-gold">Zapisano. Bot weźmie to w ciągu kilku sekund.</p>}
      <button type="button" className="btn-accent mt-4" onClick={() => void save()}>
        Zapisz AutoMod
      </button>
    </ForestCard>
  );
}

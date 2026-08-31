"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiPost } from "@/lib/api";
import { useQuery } from "@/lib/useQuery";
import type { MusicState } from "@/lib/types";

export default function AdminMusicPage() {
  const query = useQuery<MusicState>("/music");
  const [queryText, setQueryText] = useState("");
  const [volume, setVolume] = useState(query.data?.volume ?? 80);
  const [error, setError] = useState<string | null>(null);
  const state = query.data;
  const queue = state?.queue || [];

  async function act(path: string, body?: Record<string, unknown>) {
    setError(null);
    try {
      await apiPost(path, body);
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Akcja muzyki nie powiodła się");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ForestCard title="Odtwarzacz">
        <EmptyState loading={query.loading} error={query.error}>
          <p className="font-serif text-xl">{state?.current?.title || "Nic nie jest odtwarzane"}</p>
          <p className="mt-1 text-sm text-forest-moss">{state?.current?.author || "—"}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-accent" onClick={() => void act("/music/pause")}>
              {state?.paused || !state?.playing ? "Play / Wznów" : "Pause"}
            </button>
            <button type="button" className="btn-ghost" onClick={() => void act("/music/skip")}>
              Skip
            </button>
            <button type="button" className="btn-danger" onClick={() => void act("/music/stop")}>
              Stop
            </button>
          </div>
          <label className="mt-5 block">
            <span className="label">Głośność {volume}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              onMouseUp={() => void act("/music/volume", { volume })}
              className="w-full"
            />
          </label>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void act("/music/play", { query: queryText }).then(() => setQueryText(""));
            }}
          >
            <input className="field" value={queryText} onChange={(e) => setQueryText(e.target.value)} placeholder="Tytuł lub URL" />
            <button type="submit" className="btn-gold">
              Play
            </button>
          </form>
          {error && <p className="mt-3 text-sm text-[#e0a0a0]">{error}</p>}
        </EmptyState>
      </ForestCard>
      <ForestCard title="Kolejka">
        <EmptyState empty={queue.length === 0} emptyText="Kolejka jest pusta.">
          <ol className="space-y-2 text-sm">
            {queue.map((track, index) => (
              <li key={`${track.uri || track.title}-${index}`}>
                {index + 1}. {track.title || "Utwór"} {track.author ? `— ${track.author}` : ""}
              </li>
            ))}
          </ol>
        </EmptyState>
      </ForestCard>
    </div>
  );
}

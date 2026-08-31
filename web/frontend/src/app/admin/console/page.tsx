"use client";

import { useEffect, useRef, useState } from "react";
import { ForestCard } from "@/components/ForestCard";
import { apiGet, apiPost, pickList } from "@/lib/api";
import { getSocket } from "@/lib/socket";

type Line = { id: string; text: string };

export default function AdminConsolePage() {
  const [lines, setLines] = useState<Line[]>([]);
  const [command, setCommand] = useState("");
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void apiGet<unknown>("/console?take=200")
      .then((data) => {
        if (!active) return;
        const history = pickList<{ id?: string; line?: string; content?: string }>(data, ["logs", "lines", "console"]);
        setLines(
          history.map((row, index) => ({
            id: row.id || `h-${index}`,
            text: row.line || row.content || String(row)
          }))
        );
      })
      .catch(() => undefined);

    const socket = getSocket();
    const onLine = (payload: unknown) => {
      const text = typeof payload === "string" ? payload : String((payload as { line?: string })?.line || "");
      if (!text) return;
      setLines((prev) => [...prev.slice(-400), { id: `${Date.now()}-${Math.random()}`, text }]);
    };
    socket.on("console", onLine);
    socket.on("console:line", onLine);
    return () => {
      active = false;
      socket.off("console", onLine);
      socket.off("console:line", onLine);
    };
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [lines]);

  async function send() {
    setError(null);
    try {
      await apiPost("/server/command", { command });
      setCommand("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Komenda odrzucona");
    }
  }

  return (
    <ForestCard title="Konsola Minecraft">
      <div ref={scroller} className="forest-scroll h-[480px] overflow-y-auto rounded-lg bg-[#070b08] p-3 font-mono text-xs leading-6">
        {lines.length === 0 ? (
          <p className="text-forest-moss">Oczekiwanie na zdarzenia konsoli…</p>
        ) : (
          lines.map((line) => <div key={line.id}>{line.text}</div>)
        )}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input className="field font-mono" value={command} onChange={(e) => setCommand(e.target.value)} placeholder="> komenda" />
        <button type="submit" className="btn-accent">
          Wyślij
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-[#e0a0a0]">{error}</p>}
    </ForestCard>
  );
}

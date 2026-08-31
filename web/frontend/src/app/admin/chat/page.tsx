"use client";

import { useEffect, useRef, useState } from "react";
import { ForestCard } from "@/components/ForestCard";
import { apiGet, apiPost, pickList } from "@/lib/api";
import { formatTimePL } from "@/lib/format";
import { getSocket } from "@/lib/socket";
import type { ChatLine } from "@/lib/types";

function asLine(payload: unknown): ChatLine | null {
  if (!payload || typeof payload !== "object") return null;
  const rec = payload as Record<string, unknown>;
  const content = String(rec.content || rec.message || "");
  if (!content) return null;
  return {
    id: String(rec.id || `${Date.now()}-${Math.random()}`),
    nick: String(rec.nick || rec.author || "Unknown"),
    rank: String(rec.rank || "GRACZ"),
    content,
    createdAt: typeof rec.createdAt === "string" ? rec.createdAt : new Date().toISOString()
  };
}

export default function AdminChatPage() {
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void apiGet<unknown>("/chat?take=100")
      .then((data) => {
        if (!active) return;
        setLines(pickList<ChatLine>(data, ["messages", "chat"]));
      })
      .catch(() => undefined);

    const socket = getSocket();
    const onChat = (payload: unknown) => {
      const line = asLine(payload);
      if (!line) return;
      setLines((prev) => [...prev.slice(-300), line]);
    };
    socket.on("chat", onChat);
    socket.on("chat:saved", onChat);
    return () => {
      active = false;
      socket.off("chat", onChat);
      socket.off("chat:saved", onChat);
    };
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [lines]);

  async function send() {
    setError(null);
    try {
      await apiPost("/chat", { content });
      setContent("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się wysłać wiadomości");
    }
  }

  return (
    <ForestCard title="Czat na żywo">
      <div ref={scroller} className="forest-scroll h-[480px] space-y-2 overflow-y-auto rounded-lg bg-[#070b08] p-3">
        {lines.length === 0 ? (
          <p className="text-sm text-forest-moss">Brak wiadomości.</p>
        ) : (
          lines.map((line, index) => (
            <p key={line.id || index} className="text-sm">
              <span className="text-forest-muted">{formatTimePL(line.createdAt)}</span>{" "}
              <span className="text-forest-gold">[{line.rank || "GRACZ"}]</span> {line.nick}: {line.content}
            </p>
          ))
        )}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input className="field" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Wiadomość do Minecrafta" />
        <button type="submit" className="btn-accent">
          Wyślij
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-[#e0a0a0]">{error}</p>}
    </ForestCard>
  );
}

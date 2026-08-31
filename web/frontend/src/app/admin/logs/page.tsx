"use client";

import { useMemo, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { pickList } from "@/lib/api";
import { formatDatePL } from "@/lib/format";
import { useQuery } from "@/lib/useQuery";
import type { AuditLog, AuditSource } from "@/lib/types";

const SOURCES: Array<AuditSource | ""> = ["", "WEB", "DISCORD", "MINECRAFT", "API", "SYSTEM"];

export default function AdminLogsPage() {
  const [source, setSource] = useState<AuditSource | "">("");
  const [action, setAction] = useState("");
  const [search, setSearch] = useState("");
  const [submitted, setSubmitted] = useState({ source: "", action: "", search: "" });

  const path = useMemo(() => {
    const params = new URLSearchParams();
    if (submitted.source) params.set("source", submitted.source);
    if (submitted.action) params.set("action", submitted.action);
    if (submitted.search) params.set("q", submitted.search);
    params.set("take", "100");
    return `/logs?${params.toString()}`;
  }, [submitted]);

  const query = useQuery<{ logs?: AuditLog[] }>(path);
  const logs = pickList<AuditLog>(query.data, ["logs"]);

  return (
    <ForestCard title="Logi">
      <form
        className="mb-4 grid gap-2 md:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted({ source, action: action.trim(), search: search.trim() });
        }}
      >
        <select className="field" value={source} onChange={(e) => setSource(e.target.value as AuditSource | "")}>
          {SOURCES.map((item) => (
            <option key={item || "all"} value={item}>
              {item || "Wszystkie źródła"}
            </option>
          ))}
        </select>
        <input className="field" value={action} onChange={(e) => setAction(e.target.value)} placeholder="Akcja" />
        <input className="field" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Szukaj" />
        <button type="submit" className="btn-accent">
          Filtruj
        </button>
      </form>
      <EmptyState loading={query.loading} error={query.error} empty={logs.length === 0} emptyText="Brak logów dla wybranych filtrów.">
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left">
            <thead className="text-forest-moss">
              <tr>
                <th className="pb-2">Czas</th>
                <th className="pb-2">Źródło</th>
                <th className="pb-2">Akcja</th>
                <th className="pb-2">Autor</th>
                <th className="pb-2">Cel</th>
                <th className="pb-2">Powód</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-t border-forest-border">
                  <td className="py-2">{formatDatePL(log.createdAt)}</td>
                  <td>{log.source}</td>
                  <td>{log.action}</td>
                  <td>{log.actorName}</td>
                  <td>{log.target || "—"}</td>
                  <td>{log.reason || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </EmptyState>
    </ForestCard>
  );
}

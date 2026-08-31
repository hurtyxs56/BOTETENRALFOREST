"use client";

import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ForestCard } from "@/components/ForestCard";
import { apiPatch, pickList } from "@/lib/api";
import { roleLabel } from "@/lib/auth";
import { useQuery } from "@/lib/useQuery";
import { ALL_PERMISSIONS, type AuthUser, type WebRole } from "@/lib/types";

const ROLES: WebRole[] = ["OWNER", "ADMIN", "MODERATOR", "HELPER", "SUPPORT", "USER"];

export default function AdminUsersPage() {
  const query = useQuery<{ users?: AuthUser[] }>("/users");
  const users = pickList<AuthUser>(query.data, ["users"]);
  const [selected, setSelected] = useState<AuthUser | null>(null);
  const [role, setRole] = useState<WebRole>("USER");
  const [perms, setPerms] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  function open(user: AuthUser) {
    setSelected(user);
    setRole(user.role);
    setPerms(user.extraPerms || []);
    setError(null);
  }

  async function save() {
    if (!selected) return;
    setError(null);
    try {
      await apiPatch(`/users/${selected.id}`, { role, extraPerms: perms });
      setSelected(null);
      await query.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się zapisać użytkownika");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <ForestCard title="Użytkownicy">
        <EmptyState loading={query.loading} error={query.error} empty={users.length === 0} emptyText="Brak użytkowników.">
          <div className="overflow-x-auto text-sm">
            <table className="w-full text-left">
              <thead className="text-forest-moss">
                <tr>
                  <th className="pb-2">Nazwa</th>
                  <th className="pb-2">Rola</th>
                  <th className="pb-2">Uprawnienia</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-t border-forest-border">
                    <td className="py-2">
                      <button type="button" className="hover:text-forest-gold" onClick={() => open(user)}>
                        {user.discordName}
                      </button>
                    </td>
                    <td>{roleLabel(user.role)}</td>
                    <td className="text-forest-moss">{(user.extraPerms || []).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </EmptyState>
      </ForestCard>
      <ForestCard title={selected ? selected.discordName : "Edytor"}>
        {!selected ? (
          <p className="text-sm text-forest-moss">Wybierz użytkownika, aby zmienić rolę i uprawnienia.</p>
        ) : (
          <div className="space-y-3">
            <label className="block">
              <span className="label">Rola</span>
              <select className="field" value={role} onChange={(e) => setRole(e.target.value as WebRole)}>
                {ROLES.map((item) => (
                  <option key={item} value={item}>
                    {roleLabel(item)}
                  </option>
                ))}
              </select>
            </label>
            <div className="forest-scroll max-h-80 space-y-1 overflow-y-auto">
              {ALL_PERMISSIONS.map((perm) => (
                <label key={perm} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={perms.includes(perm)}
                    onChange={(e) => setPerms((prev) => (e.target.checked ? [...prev, perm] : prev.filter((item) => item !== perm)))}
                  />
                  <span className="font-mono text-xs">{perm}</span>
                </label>
              ))}
            </div>
            {error && <p className="text-sm text-[#e0a0a0]">{error}</p>}
            <button type="button" className="btn-accent w-full" onClick={() => void save()}>
              Zapisz
            </button>
          </div>
        )}
      </ForestCard>
    </div>
  );
}

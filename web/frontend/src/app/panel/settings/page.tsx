"use client";

import { ForestCard } from "@/components/ForestCard";
import { logout, roleLabel, useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";

export default function PanelSettingsPage() {
  const { user } = useAuth();
  const router = useRouter();

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ForestCard title="Sesja">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-forest-moss">Discord</dt>
            <dd>{user?.discordName}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-forest-moss">Rola</dt>
            <dd>{roleLabel(user?.role)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-forest-moss">ID</dt>
            <dd className="break-all text-xs">{user?.discordId}</dd>
          </div>
        </dl>
        <button
          type="button"
          className="btn-ghost mt-5"
          onClick={async () => {
            await logout();
            router.replace("/login");
          }}
        >
          Wyloguj
        </button>
      </ForestCard>
      <ForestCard title="Konto Minecraft">
        <p className="text-sm text-forest-moss">
          Powiązanie Discord ↔ Minecraft zarządzasz w zakładce Minecraft. Kod /link jest jednorazowy i wygasa po 15 minutach.
        </p>
      </ForestCard>
    </div>
  );
}

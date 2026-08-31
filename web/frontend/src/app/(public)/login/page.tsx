"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ForestCard } from "@/components/ForestCard";
import { DISCORD_LOGIN_URL, isStaff, useAuth } from "@/lib/auth";
import Link from "next/link";

function LoginInner() {
  const params = useSearchParams();
  const { user } = useAuth();
  const error = params.get("error");
  const errorText =
    error === "denied"
      ? "Logowanie zostało odrzucone."
      : error === "state"
        ? "Sesja logowania wygasła. Spróbuj ponownie."
        : error === "token" || error === "user"
          ? "Discord nie zwrócił poprawnych danych."
          : error
            ? "Nie udało się zalogować."
            : null;

  if (user) {
    const dest = isStaff(user.role) ? "/admin" : "/panel";
    return (
      <div className="mx-auto max-w-md">
        <ForestCard>
          <div className="text-center">
            <p className="page-kicker">Konto</p>
            <h1 className="font-serif text-3xl">Jesteś zalogowany</h1>
            <p className="mt-2 text-sm text-forest-moss">{user.discordName}</p>
            <Link href={dest} className="btn-accent mt-6">
              Przejdź do panelu
            </Link>
          </div>
        </ForestCard>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <ForestCard>
        <div className="text-center">
          <p className="page-kicker">Eternal Forest</p>
          <h1 className="font-serif text-3xl">Panel edycji bota</h1>
          <p className="mt-3 text-sm leading-relaxed text-forest-moss">
            Logowanie wyłącznie przez Discord OAuth2. Role z gildii decydują, czy widzisz dashboard staffu, czy panel użytkownika.
          </p>
          {errorText && <p className="mt-4 rounded-xl border border-[#5a2828] bg-[#3a1616]/40 px-3 py-2 text-sm text-[#e0a0a0]">{errorText}</p>}
          <a href={DISCORD_LOGIN_URL} className="btn-discord mt-8">
            Zaloguj przez Discord
          </a>
          <p className="mt-4 text-xs text-forest-muted">Nie publikujemy tokenów, haseł ani kluczy API.</p>
        </div>
      </ForestCard>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}

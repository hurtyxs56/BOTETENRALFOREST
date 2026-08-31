"use client";

import Link from "next/link";
import { LogOut, Menu } from "lucide-react";
import { discordAvatarUrl, roleLabel, useAuth } from "@/lib/auth";

type Props = {
  title: string;
  onMenu: () => void;
};

export function Topbar({ title, onMenu }: Props) {
  const { user, signOut } = useAuth();
  const avatar = user ? discordAvatarUrl(user) : null;

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-forest-border bg-[#060907]/85 px-4 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <button type="button" className="btn-ghost lg:hidden" onClick={onMenu} aria-label="Otwórz menu">
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="font-serif text-lg">{title}</h1>
      </div>
      <div className="flex items-center gap-3 text-sm">
        <Link href="/" className="hidden text-forest-moss hover:text-forest-text sm:inline">
          Strona publiczna
        </Link>
        {user && (
          <div className="flex items-center gap-2">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" className="h-8 w-8 rounded-full" />
            ) : (
              <span className="grid h-8 w-8 place-items-center rounded-full bg-forest-card text-xs">{user.discordName.slice(0, 1)}</span>
            )}
            <div className="hidden leading-tight sm:block">
              <p>{user.discordName}</p>
              <p className="text-xs text-forest-moss">{roleLabel(user.role)}</p>
            </div>
            <button type="button" className="btn-ghost px-2" onClick={() => void signOut()} aria-label="Wyloguj">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Menu, X } from "lucide-react";
import { useState } from "react";
import { DISCORD_LOGIN_URL, isStaff, useAuth } from "@/lib/auth";

const LINKS = [
  { href: "/", label: "Start" },
  { href: "/funkcje", label: "Funkcje" },
  { href: "/komendy", label: "Komendy" },
  { href: "/discord", label: "Zaproś bota" }
];

export function PublicNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const accountHref = user ? (isStaff(user.role) ? "/admin" : "/panel") : "/login";
  const accountLabel = user ? "Panel bota" : "Zaloguj";

  return (
    <header className="public-nav">
      <div className="mx-auto flex h-[4.25rem] max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5 font-serif text-lg tracking-tight">
          <span className="brand-mark">
            <Bot className="h-4 w-4" />
          </span>
          Eternal Forest
          <span className="hidden text-[10px] font-sans font-semibold uppercase tracking-[0.18em] text-forest-moss sm:inline">
            Bot
          </span>
        </Link>
        <nav className="hidden items-center gap-5 lg:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`nav-link ${pathname === link.href ? "is-active" : ""}`}
            >
              {link.label}
            </Link>
          ))}
          {user ? (
            <Link href={accountHref} className="btn-accent !py-2">
              {accountLabel}
            </Link>
          ) : (
            <a href={DISCORD_LOGIN_URL} className="btn-accent !py-2">
              Panel
            </a>
          )}
        </nav>
        <button type="button" className="btn-ghost lg:hidden" onClick={() => setOpen(true)} aria-label="Menu">
          <Menu className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)}>
          <aside
            className="absolute right-0 top-0 flex h-full w-[min(20rem,88vw)] flex-col gap-1 border-l border-forest-border bg-[#0c140f] p-5 shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="font-serif text-lg">Menu</span>
              <button type="button" className="btn-ghost !px-2" onClick={() => setOpen(false)} aria-label="Zamknij">
                <X className="h-5 w-5" />
              </button>
            </div>
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`rounded-xl px-3 py-2.5 text-sm ${pathname === link.href ? "bg-forest-accent/15 text-forest-text" : "text-forest-moss hover:bg-white/5 hover:text-forest-text"}`}
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <Link href={accountHref} className="btn-accent mt-4" onClick={() => setOpen(false)}>
                {accountLabel}
              </Link>
            ) : (
              <a href={DISCORD_LOGIN_URL} className="btn-accent mt-4">
                Zaloguj przez Discord
              </a>
            )}
          </aside>
        </div>
      )}
    </header>
  );
}

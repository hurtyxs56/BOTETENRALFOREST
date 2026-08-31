"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bot,
  Coins,
  Gift,
  Headphones,
  Home,
  MessageSquare,
  Newspaper,
  Plug,
  ScrollText,
  Settings,
  Shield,
  ShoppingBag,
  Terminal,
  Ticket,
  Trees,
  Trophy,
  UserRound,
  Users,
  Gamepad2,
  X
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const PLAYER_NAV: NavItem[] = [
  { href: "/panel", label: "Dashboard", icon: Home },
  { href: "/panel/profile", label: "Profil", icon: UserRound },
  { href: "/panel/minecraft", label: "Minecraft", icon: Gamepad2 },
  { href: "/panel/stats", label: "Statystyki", icon: BarChart3 },
  { href: "/panel/ranks", label: "Rankingi", icon: Trophy },
  { href: "/panel/rewards", label: "Nagrody", icon: Gift },
  { href: "/panel/shop", label: "Sklep", icon: ShoppingBag },
  { href: "/panel/tickets", label: "Tickety", icon: Ticket },
  { href: "/panel/notifications", label: "Powiadomienia", icon: Bell },
  { href: "/panel/settings", label: "Ustawienia", icon: Settings }
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: Home },
  { href: "/admin/players", label: "Gracze", icon: Users },
  { href: "/admin/minecraft", label: "Minecraft", icon: Gamepad2 },
  { href: "/admin/moderation", label: "Moderacja", icon: Shield },
  { href: "/admin/automod", label: "AutoMod", icon: Bot },
  { href: "/admin/tickets", label: "Tickety", icon: Ticket },
  { href: "/admin/giveaways", label: "Giveaways", icon: Gift },
  { href: "/admin/events", label: "Eventy", icon: Trophy },
  { href: "/admin/roles", label: "Role", icon: UserRound },
  { href: "/admin/announcements", label: "Ogłoszenia", icon: Newspaper },
  { href: "/admin/news", label: "Aktualności", icon: ScrollText },
  { href: "/admin/logs", label: "Logi", icon: ScrollText },
  { href: "/admin/economy", label: "Ekonomia", icon: Coins },
  { href: "/admin/shop", label: "Sklep", icon: ShoppingBag },
  { href: "/admin/settings", label: "Konfiguracja", icon: Settings },
  { href: "/admin/integrations", label: "Integracje", icon: Plug },
  { href: "/admin/console", label: "Konsola", icon: Terminal },
  { href: "/admin/chat", label: "Chat", icon: MessageSquare },
  { href: "/admin/music", label: "Muzyka", icon: Headphones },
  { href: "/admin/analytics", label: "Analityka", icon: BarChart3 },
  { href: "/admin/users", label: "Użytkownicy", icon: Users }
];

type Props = {
  variant: "player" | "admin";
  open: boolean;
  onClose: () => void;
};

export function Sidebar({ variant, open, onClose }: Props) {
  const pathname = usePathname();
  const items = variant === "admin" ? ADMIN_NAV : PLAYER_NAV;
  const home = variant === "admin" ? "/admin" : "/panel";

  return (
    <>
      {open && <button type="button" className="fixed inset-0 z-30 bg-black/55 lg:hidden" onClick={onClose} aria-label="Zamknij menu" />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-forest-border bg-[#0a100c] shadow-[8px_0_40px_rgba(0,0,0,0.25)] transition-transform lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-forest-border px-4">
          <Link href={home} className="flex items-center gap-2 font-serif" onClick={onClose}>
            <Trees className="h-5 w-5 text-forest-accent" />
            <span>
              Eternal Forest
              <span className="block text-[10px] uppercase tracking-[0.18em] text-forest-moss">
                {variant === "admin" ? "Edycja bota" : "Panel"}
              </span>
            </span>
          </Link>
          <button type="button" className="lg:hidden" onClick={onClose} aria-label="Zamknij">
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="forest-scroll flex-1 space-y-0.5 overflow-y-auto p-3">
          {items.map((item) => {
            const active = item.href === home ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`sidebar-link ${active ? "is-active" : ""}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

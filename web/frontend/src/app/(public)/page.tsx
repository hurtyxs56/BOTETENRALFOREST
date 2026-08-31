"use client";

import Link from "next/link";
import {
  Bot,
  Gift,
  Headphones,
  MessageCircle,
  Shield,
  Ticket,
  Wand2
} from "lucide-react";
import { ForestCard } from "@/components/ForestCard";
import { DISCORD_LOGIN_URL, useAuth } from "@/lib/auth";

const BOT_INVITE =
  process.env.NEXT_PUBLIC_BOT_INVITE ||
  "https://discord.com/oauth2/authorize?scope=bot%20applications.commands";

export default function HomePage() {
  const { user } = useAuth();
  const panelHref = user ? "/admin" : "/login";

  return (
    <div className="space-y-8">
      <section className="landing-hero">
        <div>
          <p className="page-kicker">Edycja Discord · Panel WWW</p>
          <h1 className="hero-title">
            <span>Eternal Forest Bot</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-forest-moss">
            Centrum zarządzania botem: AutoMod, tickety, muzyka, giveawaye, eventy, logi i most Minecraft.
            Konfigurujesz wszystko z panelu — bez restartu.
          </p>
          <div className="mt-5 status-pills">
            <span className="status-pill">slash commands</span>
            <span className="status-pill">OAuth2</span>
            <span className="status-pill">live dashboard</span>
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={panelHref} className="btn-accent px-6 py-3">
              Otwórz panel bota
            </Link>
            <a href={BOT_INVITE} className="btn-discord !w-auto px-6 py-3" target="_blank" rel="noreferrer">
              <Bot className="h-4 w-4" />
              Zaproś bota
            </a>
          </div>
        </div>

        <aside className="discord-window" aria-label="Podgląd komend bota">
          <header>
            <i />
            <span className="ml-6"># bot-setup</span>
          </header>
          <ul>
            <li>
              <div>
                <div className="bot-name">
                  Eternal Forest
                  <span className="bot-tag">BOT</span>
                </div>
                Panel WWW jest gotowy. Użyj <span className="cmd">/setup</span>, żeby utworzyć kanały ticketów, logów i statusu.
              </div>
            </li>
            <li>
              <div>
                <div className="bot-name">
                  Eternal Forest
                  <span className="bot-tag">BOT</span>
                </div>
                AutoMod działa na żywo. Zmiany z panelu wchodzą bez restartu procesu.
              </div>
            </li>
            <li>
              <div>
                <div className="bot-name">
                  Eternal Forest
                  <span className="bot-tag">BOT</span>
                </div>
                <span className="cmd">/ticket</span> <span className="cmd">/music</span> <span className="cmd">/giveaway</span>{" "}
                <span className="cmd">/panel</span>
              </div>
            </li>
          </ul>
        </aside>
      </section>

      <div className="feature-grid">
        <ForestCard>
          <div className="feature-icon">
            <Shield className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">AutoMod i moderacja</h2>
          <p className="mt-2 text-sm leading-relaxed text-forest-moss">
            Spam, flood, reklamy, zaproszenia, CAPS i bad words. Kary i logi z poziomu panelu albo Discorda.
          </p>
        </ForestCard>
        <ForestCard>
          <div className="feature-icon">
            <Ticket className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">Tickety</h2>
          <p className="mt-2 text-sm leading-relaxed text-forest-moss">
            Ten sam system na Discordzie i w WWW. Staff odpowiada z panelu, gracz widzi historię.
          </p>
        </ForestCard>
        <ForestCard>
          <div className="feature-icon">
            <Headphones className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">Muzyka</h2>
          <p className="mt-2 text-sm leading-relaxed text-forest-moss">
            Play, pauza, skip, głośność i kolejka — sterowane komendą <span className="cmd">/music</span> albo z dashboardu.
          </p>
        </ForestCard>
        <ForestCard>
          <div className="feature-icon">
            <Gift className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">Giveaway i eventy</h2>
          <p className="mt-2 text-sm leading-relaxed text-forest-moss">
            Start, edycja i zakończenie z panelu. Bot ogłasza zwycięzców na kanale.
          </p>
        </ForestCard>
        <ForestCard>
          <div className="feature-icon">
            <Wand2 className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">Konfiguracja live</h2>
          <p className="mt-2 text-sm leading-relaxed text-forest-moss">
            Role, powitania, kanały, logi i uprawnienia panelu. Bez ruszania plików <span className="cmd">.env</span> z poziomu UI.
          </p>
        </ForestCard>
        <ForestCard>
          <div className="feature-icon">
            <MessageCircle className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl">Most Minecraft</h2>
          <p className="mt-2 text-sm leading-relaxed text-forest-moss">
            Opcjonalny most: status, chat, kary i <span className="cmd">/link</span>. To moduł bota — nie osobna strona serwera.
          </p>
        </ForestCard>
      </div>

      <section>
        <header className="page-hero mb-4">
          <p className="page-kicker">Uruchomienie</p>
          <h2 className="font-serif text-2xl">Trzy kroki</h2>
        </header>
        <div className="steps">
          <ForestCard>
            <span className="step-num">1</span>
            <h3 className="font-serif text-lg">Zaproś bota</h3>
            <p className="mt-2 text-sm text-forest-moss">Nadaj uprawnienia slash commands i moderacji na swoim serwerze Discord.</p>
          </ForestCard>
          <ForestCard>
            <span className="step-num">2</span>
            <h3 className="font-serif text-lg">Wpisz /setup</h3>
            <p className="mt-2 text-sm text-forest-moss">Bot utworzy kategorię ticketów, logów, giveawayów i kanał statusu.</p>
          </ForestCard>
          <ForestCard>
            <span className="step-num">3</span>
            <h3 className="font-serif text-lg">Wejdź do panelu</h3>
            <p className="mt-2 text-sm text-forest-moss">Zaloguj się Discord OAuth2 i edytuj AutoMod, muzykę oraz uprawnienia.</p>
          </ForestCard>
        </div>
      </section>

      <ForestCard className="cta-band">
        <div>
          <p className="page-kicker !mb-2">Panel edycji</p>
          <h2 className="font-serif text-2xl">Zarządzaj botem z przeglądarki</h2>
          <p className="mt-1 max-w-xl text-sm text-forest-moss">
            Logowanie tylko przez Discord. Role z gildii mapują się na OWNER, ADMIN, MODERATOR, HELPER i SUPPORT.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={DISCORD_LOGIN_URL} className="btn-accent">
            Zaloguj przez Discord
          </a>
          <Link href="/komendy" className="btn-ghost">
            Lista komend
          </Link>
        </div>
      </ForestCard>
    </div>
  );
}

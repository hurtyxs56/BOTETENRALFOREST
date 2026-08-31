"use client";

import { Bot } from "lucide-react";
import { ForestCard } from "@/components/ForestCard";

const BOT_INVITE =
  process.env.NEXT_PUBLIC_BOT_INVITE ||
  "https://discord.com/oauth2/authorize?scope=bot%20applications.commands";

export default function DiscordPage() {
  return (
    <div className="mx-auto max-w-xl">
      <ForestCard>
        <div className="text-center">
          <span className="feature-icon mx-auto">
            <Bot className="h-5 w-5" />
          </span>
          <p className="page-kicker mt-4">OAuth2</p>
          <h1 className="font-serif text-3xl">Zaproś bota</h1>
          <p className="mt-3 text-sm leading-relaxed text-forest-moss">
            Dodaj Eternal Forest na swój serwer Discord. Potem <span className="cmd">/setup</span> i logowanie do panelu edycji.
          </p>
          <a href={BOT_INVITE} target="_blank" rel="noreferrer" className="btn-discord mt-6 inline-flex w-auto px-8">
            Zaproś na Discord
          </a>
        </div>
      </ForestCard>
    </div>
  );
}

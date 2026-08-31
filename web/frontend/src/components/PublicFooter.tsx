import Link from "next/link";
import { Bot } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="site-footer">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="flex items-center gap-2 font-serif text-xl">
            <Bot className="h-5 w-5 text-forest-accent" />
            Eternal Forest Bot
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-forest-moss">
            Panel edycji bota Discord: AutoMod, tickety, muzyka, eventy i opcjonalny most Minecraft.
          </p>
        </div>
        <div>
          <p className="label">Produkt</p>
          <div className="flex flex-col gap-2 text-sm text-forest-moss">
            <Link href="/funkcje" className="hover:text-forest-text">Funkcje</Link>
            <Link href="/komendy" className="hover:text-forest-text">Komendy</Link>
            <Link href="/discord" className="hover:text-forest-text">Zaproś bota</Link>
          </div>
        </div>
        <div>
          <p className="label">Panel</p>
          <div className="flex flex-col gap-2 text-sm text-forest-moss">
            <Link href="/login" className="hover:text-forest-text">Logowanie OAuth2</Link>
            <Link href="/admin" className="hover:text-forest-text">Dashboard staffu</Link>
            <span className="text-forest-gold">discord.js · Fastify · Next.js</span>
          </div>
        </div>
      </div>
      <p className="border-t border-forest-border/80 py-5 text-center text-xs text-forest-muted">
        © {new Date().getFullYear()} Eternal Forest · edycja bota Discord
      </p>
    </footer>
  );
}

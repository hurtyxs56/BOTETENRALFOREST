# Troubleshooting

**Bot nie startuje** — brak `DISCORD_TOKEN` albo `API_KEY`. Sprawdź, czy API odpowiada na `GET /status`.

**OAuth „state”** — callback musi być identyczny z `DISCORD_REDIRECT_URI` w portalu Discord.

**Panel 401** — cookie sesji wymaga tego samego hosta co `PUBLIC_WEB_URL` / CORS origin.

**Most offline** — plugin: URL `ws://host:4000/bridge`, ten sam `BRIDGE_SECRET`. Firewall na 4000.

**Kod /link nieważny** — 15 minut ważności, nick musi być taki sam jak przy generowaniu kodu.

**Muzyka cisza** — Lavalink w Compose, hasło zgodne z `LAVALINK_PASSWORD`. Włącz Message Content Intent.

**CSRF** — mutacje z przeglądarki muszą mieć `credentials: 'include'` i `X-CSRF-Token`.

**Prisma** — `npm run db:generate` po zmianie `database/prisma/schema.prisma`.

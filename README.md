# Eternal Forest Bot

Panel edycji bota Discord + API + opcjonalny most Minecraft. Jedna baza PostgreSQL.

```
Discord Bot  ↔  API (Fastify)  ↔  Panel WWW (Next.js)
                     ↕
              PostgreSQL / Redis
                     ↕
           Paper plugin (opcjonalnie)
```

## Szybki start (Docker)

1. Skopiuj `.env.example` → `.env` i uzupełnij `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_GUILD_ID`, `SESSION_SECRET`, `API_KEY`, `BRIDGE_SECRET`.
2. `docker compose up --build`
3. Panel: http://localhost:3000  
   API: http://localhost:4000  
   Logowanie: przycisk Discord OAuth2.

Pierwszy zalogowany użytkownik zostaje **OWNER**.

## Lokalnie bez Dockera

Wymagane: Node 20, PostgreSQL 16, Redis 7, Java 21 (plugin).

```bash
cp .env.example .env
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run dev --workspace=@eternal-forest/api
npm run dev --workspace=@eternal-forest/web
npm run dev --workspace=@eternal-forest/bot
```

Plugin: `cd minecraft-plugin && mvn -q package` → wrzuć `target/EternalForestBridge-1.0.0.jar` do `plugins/`. W `config.yml` ustaw ten sam `bridge.secret` co `BRIDGE_SECRET`.

## Discord

- Portal: Message Content Intent, Server Members Intent.
- Redirect OAuth: `DISCORD_REDIRECT_URI` (domyślnie `http://localhost:4000/auth/discord/callback`).
- Zakresy: `identify email guilds guilds.members.read`.
- Komenda `/setup` tworzy kanały ticketów, logów i statusu.
- Muzyka wymaga Lavalink (serwis w `docker-compose.yml`).

## Minecraft

Most WebSocket: `ws://API:4000/bridge?secret=BRIDGE_SECRET`.  
Komendy z panelu idą wyłącznie przez `Bukkit.dispatchCommand` — bez poleceń systemu.

Łączenie kont: panel lub `/link nick` na Discordzie → kod → `/link KOD` w grze.

## Bezpieczeństwo

Sekrety tylko w `.env`. Panel i logi nie pokazują `DISCORD_TOKEN`, haseł bazy, `API_KEY`, `RCON` ani `BRIDGE_SECRET`. CSRF + sesje cookie + rate limit na `/auth`. Konsola Minecraft filtruje metaznaki powłoki.

## Dokumentacja

Szczegóły w `docs/`.

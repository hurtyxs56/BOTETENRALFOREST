# Konfiguracja

Wszystkie sekrety są w `.env` (szablon: `.env.example`).

## Discord

| Zmienna | Opis |
|---|---|
| `DISCORD_TOKEN` | Token bota |
| `DISCORD_CLIENT_ID` | ID aplikacji |
| `DISCORD_CLIENT_SECRET` | Secret OAuth2 |
| `DISCORD_GUILD_ID` | Gildia, z której brane są role panelu |
| `DISCORD_REDIRECT_URI` | Callback OAuth (`/auth/discord/callback`) |
| `DISCORD_ROLE_*` | Snowflake ról → OWNER / ADMIN / MODERATOR / HELPER / SUPPORT |

## API i sesje

`SESSION_SECRET` ≥ 32 znaki. `API_KEY` dla bota i pluginu (nagłówek `Authorization: Bearer` lub `X-API-Key`). `BRIDGE_SECRET` wyłącznie dla WebSocket `/bridge`.

## Baza

`DATABASE_URL` — PostgreSQL. `REDIS_URL` — sesje, cache statusu, stan muzyki.

## Minecraft

`MC_QUERY_HOST` / `MC_QUERY_PORT` to zapas. Źródłem prawdy jest plugin (TPS, gracze, chat).

W `plugins/EternalForestBridge/config.yml`:

```yaml
bridge:
  url: auto
  port: 4000
  secret: TEN_SAM_CO_BRIDGE_SECRET
server:
  ip: 89.144.32.66
  port: 10185
```

## Lavalink

`LAVALINK_HOST`, `LAVALINK_PORT`, `LAVALINK_PASSWORD` — zgodne z `docker/lavalink.yml`.

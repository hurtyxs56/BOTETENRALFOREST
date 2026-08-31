# API

Baza: `PUBLIC_API_URL` (domyślnie `http://localhost:4000`).

Autoryzacja panelu: cookie sesji `ef_session` + CSRF (`GET /auth/csrf`, nagłówek `X-CSRF-Token`).  
Bot / plugin: `Authorization: Bearer API_KEY` (bez CSRF).  
Most Minecraft: `GET /bridge` upgrade WebSocket, `?secret=` lub `X-Bridge-Secret`.

## Publiczne

`GET /status` `/server` `/players` `/players/online` `/players/nick/:nick` `/leaderboard` `/news` `/events` `/shop/products` `/ranks` `/announcements`

## Auth

`GET /auth/discord` `/auth/discord/callback` `/auth/me` `/auth/csrf`  
`POST /auth/logout`

## Panel

`POST /link/request` `/link/unlink` `GET /link/status`  
`POST /link/discord` `/link/unlink-discord` `GET /profile/discord/:discordId`  
Tickety, sklep, powiadomienia, nagrody — sesja użytkownika.

## Staff

`/players/:id/{kick,ban,unban,mute,unmute,teleport}`  
`/server/command` `/server/console` `/server/whitelist` `/chat`  
`/moderation/*` `/settings/automod` `/logs` `/analytics` `/music`  
CRUD: events, giveaways, news, products, users, ranks.

Mutacje z WWW są w `audit_logs` ze źródłem `WEB`, `DISCORD`, `MINECRAFT`, `API` lub `SYSTEM`.

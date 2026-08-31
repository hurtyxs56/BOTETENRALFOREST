# Docker

```bash
cp .env.example .env
docker compose up --build
```

Serwisy: `postgres`, `redis`, `lavalink`, `api`, `web`, `bot`.

Plugin Minecraft **nie** jest w Compose — działa na serwerze Paper.

Rebuild jednego serwisu: `docker compose up --build api`.

Dane Postgres/Redis są w wolumenach `postgres_data` / `redis_data`.

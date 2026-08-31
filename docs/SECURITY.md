# Bezpieczeństwo

- Discord OAuth2, sesje w Redis + tabeli `Session`, cookie `httpOnly` / `SameSite=Lax`.
- CSRF: cookie `ef_csrf` vs nagłówek. Wyjątki: callback OAuth, webhook sklepu, `/bridge`, żądania z `API_KEY`.
- Rate limit: 10/min na `/auth`, 200/min globalnie.
- Uprawnienia: `OWNER` ma wszystko; reszta z mapy `PERMISSIONS` + `extraPerms`.
- Konsola Minecraft: `sanitizeMinecraftCommand` odrzuca `; | & \` Runtime.exec`. Plugin wykonuje tylko `Bukkit.dispatchCommand`.
- Logi i panel redagują tokeny, hasła, `API_KEY`, `SECRET`.
- Nigdy nie commituj `.env`.

Webhook sklepu: nagłówek `x-webhook-secret` musi zgadzać się z `PAYMENT_WEBHOOK_SECRET`.

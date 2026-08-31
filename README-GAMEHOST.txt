ETERNAL FOREST — GAMEHOST NODE.JS

1. Wgraj ZAWARTOŚĆ tego folderu do katalogu głównego usługi GameHost.
   package.json, index.js, host-site.js i public-site/ mają być bezpośrednio w root.

2. Ustaw typ usługi: Node.js.

3. Start command: node index.js

4. Adres strony: http://178.63.21.58:26043
   Port 26043 jest używany przez serwer WWW.

5. Uzupełnij .env na podstawie .env.example.
   Szczególnie:
   - DISCORD_TOKEN
   - DISCORD_CLIENT_ID
   - DISCORD_CLIENT_SECRET
   - DISCORD_GUILD_ID
   - DISCORD_OWNER_ID / STAFF_DISCORD_IDS
   - API_KEY / BRIDGE_SECRET

6. W Discord Developer Portal ustaw OAuth2 Redirect URI dokładnie:
   http://178.63.21.58:26043/oauth/callback

7. Nie publikuj .env. Zawiera sekrety.

8. Po uruchomieniu w logach powinno pojawić się:
   [host] Strona: http://178.63.21.58:26043
   oraz log uruchomienia bota.

WAŻNE:
- public-site/ jest już w paczce.
- panel wymaga zalogowania Discordem i uprawnień staff.
- /rekrutacja i sklep publiczny nie wymagają staff do odczytu.
- most Minecraft używa /bridge i BRIDGE_SECRET.

package pl.eternalforest.bridge;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.format.NamedTextColor;
import org.bukkit.BanList;
import org.bukkit.ban.ProfileBanList;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.OfflinePlayer;
import org.bukkit.World;
import org.bukkit.entity.Player;
import org.bukkit.profile.PlayerProfile;
import org.java_websocket.client.WebSocketClient;
import org.java_websocket.handshake.ServerHandshake;
import pl.eternalforest.EternalForestPlugin;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.logging.Level;
import java.util.logging.Logger;
import java.util.regex.Pattern;

public final class BridgeClient {

    private static final Pattern FORBIDDEN_COMMAND = Pattern.compile(
            "[;&|`$<>\\\\]|runtime\\.exec|processbuilder|\\bcmd\\.exe\\b|\\bpowershell\\b|\\bbash\\b|\\b/bin/sh\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final int MAX_BACKOFF_MS = 30_000;

    private final EternalForestPlugin plugin;
    private final AtomicBoolean shutdown = new AtomicBoolean(false);
    private volatile Session session;
    private volatile int backoffMs = 1000;
    private volatile String lastError = "brak";
    private volatile int urlIndex = 0;
    private final AtomicBoolean reconnectScheduled = new AtomicBoolean(false);

    public BridgeClient(EternalForestPlugin plugin) {
        this.plugin = plugin;
    }

    public void start() {
        shutdown.set(false);
        connect();
    }

    public void shutdown() {
        shutdown.set(true);
        closeSession();
    }

    public void reload() {
        shutdown.set(false);
        backoffMs = 1000;
        closeSession();
        connect();
    }

    public boolean isOpen() {
        Session current = session;
        return current != null && current.isOpen();
    }

    public String lastError() {
        return lastError;
    }

    public String endpoint() {
        return resolveUrl();
    }

    public void send(String type, JsonObject payload) {
        send(type, null, payload);
    }

    public void send(String type, String id, JsonObject payload) {
        Session current = session;
        if (current == null || !current.isOpen()) {
            return;
        }
        JsonObject root = new JsonObject();
        root.addProperty("type", type);
        if (id != null && !id.isBlank()) {
            root.addProperty("id", id);
        }
        root.add("payload", payload == null ? new JsonObject() : payload);
        try {
            current.send(root.toString());
        } catch (RuntimeException exception) {
            lastError = exception.getMessage();
            plugin.getLogger().warning("Nie udalo sie wyslac ramki mostu " + type + ": " + lastError);
        }
    }

    private void connect() {
        if (shutdown.get()) {
            return;
        }
        closeSession();
        try {
            URI uri = buildUri();
            plugin.getLogger().info("Laczenie z mostem: " + resolveUrl());
            Map<String, String> headers = new LinkedHashMap<>();
            String secret = plugin.getConfig().getString("bridge.secret", "");
            headers.put("Authorization", "Bearer " + secret);
            headers.put("X-Bridge-Secret", secret);
            headers.put("User-Agent", "EternalForestBridge/1.0.0");
            Session next = new Session(uri, headers);
            session = next;
            next.connect();
        } catch (Exception exception) {
            lastError = exception.getMessage();
            plugin.getLogger().warning("Nie udalo sie nawiazac mostu: " + lastError);
            urlIndex++;
            scheduleReconnect();
        }
    }

    private String resolveUrl() {
        List<String> urls = candidateUrls();
        if (urls.isEmpty()) {
            return "ws://178.63.21.58:26043/bridge";
        }
        return urls.get(Math.floorMod(urlIndex, urls.size()));
    }

    private List<String> candidateUrls() {
        LinkedHashSet<String> out = new LinkedHashSet<>();
        String raw = plugin.getConfig().getString("bridge.url", "auto");
        if (raw != null) {
            raw = raw.trim();
        }
        if (raw != null && !raw.isEmpty() && !raw.equalsIgnoreCase("auto")) {
            out.add(normalizeWs(raw));
        }
        String site = plugin.getConfig().getString("bridge.site", "ws://178.63.21.58:26043/bridge");
        if (site != null && !site.isBlank()) {
            out.add(normalizeWs(site));
        }
        String ip = plugin.getConfig().getString("server.ip", "89.144.32.66");
        if (ip == null || ip.isBlank()) {
            ip = "89.144.32.66";
        }
        ip = ip.trim();
        int colon = ip.indexOf(':');
        if (colon > 0) {
            ip = ip.substring(0, colon);
        }
        int sitePort = plugin.getConfig().getInt("bridge.site-port", 26043);
        if (sitePort > 0) {
            out.add("ws://" + ip + ":" + sitePort + "/bridge");
        }
        int port = plugin.getConfig().getInt("bridge.port", 4000);
        if (port > 0) {
            out.add("ws://" + ip + ":" + port + "/bridge");
        }
        out.add("ws://178.63.21.58:26043/bridge");
        return new ArrayList<>(out);
    }

    private static String normalizeWs(String raw) {
        String url = raw.trim();
        if (url.startsWith("http://")) {
            url = "ws://" + url.substring(7);
        } else if (url.startsWith("https://")) {
            url = "wss://" + url.substring(8);
        }
        if (!url.contains("/bridge")) {
            url = url.endsWith("/") ? url + "bridge" : url + "/bridge";
        }
        return url;
    }

    private URI buildUri() throws Exception {
        String raw = resolveUrl();
        String secret = plugin.getConfig().getString("bridge.secret", "");
        URI base = URI.create(raw);
        String encoded = "secret=" + URLEncoder.encode(secret, StandardCharsets.UTF_8);
        String query = base.getQuery();
        String merged = (query == null || query.isBlank()) ? encoded : query + "&" + encoded;
        return new URI(base.getScheme(), base.getAuthority(), base.getPath(), merged, base.getFragment());
    }

    private void closeSession() {
        Session current = session;
        session = null;
        if (current == null) {
            return;
        }
        try {
            current.close(1001, "Zamkniecie mostu");
        } catch (RuntimeException ignored) {
            current.close();
        }
    }

    private void scheduleReconnect() {
        if (shutdown.get() || !plugin.isEnabled()) {
            return;
        }
        if (!reconnectScheduled.compareAndSet(false, true)) {
            return;
        }
        int delay = backoffMs;
        backoffMs = Math.min(MAX_BACKOFF_MS, Math.max(1000, backoffMs * 2));
        long ticks = Math.max(20L, delay / 50L);
        plugin.getServer().getScheduler().runTaskLaterAsynchronously(plugin, () -> {
            reconnectScheduled.set(false);
            if (!shutdown.get() && plugin.isEnabled() && !isOpen()) {
                connect();
            }
        }, ticks);
    }

    private void handleIncoming(String raw) {
        JsonObject root;
        try {
            root = JsonParser.parseString(raw).getAsJsonObject();
        } catch (RuntimeException exception) {
            plugin.getLogger().warning("Odrzucono niepoprawny JSON z mostu.");
            return;
        }
        String type = Payload.str(root, "type");
        String id = root.has("id") && !root.get("id").isJsonNull() ? root.get("id").getAsString() : null;
        JsonObject payload = root.has("payload") && root.get("payload").isJsonObject()
                ? root.getAsJsonObject("payload")
                : new JsonObject();
        plugin.getServer().getScheduler().runTask(plugin, () -> dispatch(type, id, payload));
    }

    private void dispatch(String type, String id, JsonObject payload) {
        try {
            switch (type) {
                case "command" -> handleCommand(id, payload);
                case "kick" -> handleKick(id, payload);
                case "ban" -> handleBan(id, payload);
                case "unban" -> handleUnban(id, payload);
                case "mute" -> handleMute(id, payload);
                case "unmute" -> handleUnmute(id, payload);
                case "teleport" -> handleTeleport(id, payload);
                case "whitelistAdd" -> handleWhitelist(id, payload, true);
                case "whitelistRemove" -> handleWhitelist(id, payload, false);
                case "broadcast" -> handleBroadcast(id, payload);
                case "chat" -> handleInboundChat(id, payload);
                case "linkResult" -> handleLinkResult(payload);
                case "mcCode" -> handleMcCode(payload);
                default -> {
                    // nieznane typy ignorujemy
                }
            }
        } catch (RuntimeException exception) {
            plugin.getLogger().log(Level.WARNING, "Blad obslugi ramki mostu " + type, exception);
            reply(id, false, exception.getMessage() == null ? "Blad mostu" : exception.getMessage());
        }
    }

    private void handleCommand(String id, JsonObject payload) {
        String command = Payload.str(payload, "command", "cmd", "line").replaceFirst("^/", "").trim();
        if (command.isEmpty()) {
            reply(id, false, "Pusta komenda");
            return;
        }
        if (FORBIDDEN_COMMAND.matcher(command).find()) {
            reply(id, false, "Komenda odrzucona przez filtr bezpieczenstwa");
            return;
        }
        if (command.length() > 500) {
            reply(id, false, "Komenda zbyt dluga");
            return;
        }
        StringBuilder captured = new StringBuilder();
        java.util.logging.Handler probe = new java.util.logging.Handler() {
            @Override
            public void publish(java.util.logging.LogRecord record) {
                if (record == null || record.getMessage() == null) {
                    return;
                }
                captured.append(Payload.redact(record.getMessage())).append('\n');
            }

            @Override
            public void flush() {
            }

            @Override
            public void close() {
            }
        };
        Logger logger = Bukkit.getLogger();
        logger.addHandler(probe);
        boolean ok;
        try {
            ok = Bukkit.dispatchCommand(Bukkit.getConsoleSender(), command);
        } finally {
            logger.removeHandler(probe);
        }
        String output = captured.toString().trim();
        if (output.isEmpty()) {
            output = ok ? "Komenda wykonana" : "Komenda nie powiodla sie";
        }
        reply(id, ok, output);
    }

    private void handleKick(String id, JsonObject payload) {
        Player player = resolveOnline(payload);
        if (player == null) {
            reply(id, false, "Gracz jest offline");
            return;
        }
        String reason = Payload.str(payload, "reason", "powod");
        if (reason.isEmpty()) {
            reason = "Wyrzucono z serwera";
        }
        player.kick(plugin.parseComponent(reason));
        reply(id, true, "Wyrzucono " + player.getName());
    }

    private void handleBan(String id, JsonObject payload) {
        OfflinePlayer target = resolveOffline(payload);
        if (target == null || target.getName() == null) {
            reply(id, false, "Nie znaleziono gracza");
            return;
        }
        String reason = Payload.str(payload, "reason", "powod");
        if (reason.isEmpty()) {
            reason = "Ban z panelu Eternal Forest";
        }
        Long durationMs = Payload.boxedLong(payload, "durationMs", "duration", "ms");
        Duration duration = (durationMs != null && durationMs > 0) ? Duration.ofMillis(durationMs) : null;
        Date expires = duration == null ? null : new Date(System.currentTimeMillis() + duration.toMillis());
        Player online = target.getPlayer();
        if (online != null) {
            if (duration != null) {
                online.ban(reason, duration, "EternalForest");
            } else {
                online.ban(reason, (Duration) null, "EternalForest");
            }
        } else if (duration != null) {
            target.ban(reason, duration, "EternalForest");
        } else {
            target.ban(reason, (Date) null, "EternalForest");
        }
        reply(id, true, "Zbanowano " + target.getName() + (expires == null ? " na zawsze" : " do " + expires));
    }

    private void handleUnban(String id, JsonObject payload) {
        OfflinePlayer target = resolveOffline(payload);
        if (target == null) {
            reply(id, false, "Nie znaleziono gracza");
            return;
        }
        PlayerProfile profile = target.getPlayerProfile();
        ((ProfileBanList) Bukkit.getBanList(BanList.Type.PROFILE)).pardon(profile);
        if (target.getName() != null) {
            pardonLegacyName(target.getName());
        }
        plugin.getStats().unmute(target.getUniqueId());
        reply(id, true, "Odbanowano " + display(target));
    }

    private void handleMute(String id, JsonObject payload) {
        OfflinePlayer target = resolveOffline(payload);
        if (target == null) {
            reply(id, false, "Nie znaleziono gracza");
            return;
        }
        Long durationMs = Payload.boxedLong(payload, "durationMs", "duration", "ms");
        if (!Payload.bool(payload, "active", true) || (durationMs != null && durationMs == 0L)) {
            plugin.getStats().unmute(target.getUniqueId());
            reply(id, true, "Zdjeto wyciszenie " + display(target));
            return;
        }
        String reason = Payload.str(payload, "reason", "powod");
        plugin.getStats().mute(target.getUniqueId(), durationMs, reason);
        Player online = target.getPlayer();
        if (online != null) {
            online.sendMessage(plugin.message("muted", Map.of("reason", plugin.getStats().getMuteReason(target.getUniqueId()))));
        }
        reply(id, true, "Wyciszono " + display(target));
    }

    private void handleUnmute(String id, JsonObject payload) {
        OfflinePlayer target = resolveOffline(payload);
        if (target == null) {
            reply(id, false, "Nie znaleziono gracza");
            return;
        }
        plugin.getStats().unmute(target.getUniqueId());
        reply(id, true, "Zdjeto wyciszenie " + display(target));
    }

    private void handleTeleport(String id, JsonObject payload) {
        Player player = resolveTeleportSource(payload);
        if (player == null) {
            reply(id, false, "Gracz jest offline");
            return;
        }
        String destNick = Payload.firstNonBlank(Payload.str(payload, "to"), Payload.str(payload, "destination"));
        String targetNick = Payload.str(payload, "target");
        if (destNick.isEmpty() && !targetNick.isEmpty() && !targetNick.equalsIgnoreCase(player.getName())) {
            destNick = targetNick;
        }
        if (!destNick.isEmpty()) {
            Player dest = Bukkit.getPlayerExact(destNick);
            if (dest == null) {
                reply(id, false, "Cel teleportacji jest offline");
                return;
            }
            player.teleport(dest.getLocation());
            reply(id, true, "Przeteleportowano " + player.getName() + " do " + dest.getName());
            return;
        }
        if (!payload.has("x") || !payload.has("y") || !payload.has("z")) {
            reply(id, false, "Brak wspolrzednych teleportacji");
            return;
        }
        String worldName = Payload.str(payload, "world");
        World world = worldName.isEmpty() ? player.getWorld() : Bukkit.getWorld(worldName);
        if (world == null) {
            reply(id, false, "Nie znaleziono swiata");
            return;
        }
        Location location = new Location(
                world,
                Payload.number(payload, "x", player.getX()),
                Payload.number(payload, "y", player.getY()),
                Payload.number(payload, "z", player.getZ()),
                (float) Payload.number(payload, "yaw", player.getLocation().getYaw()),
                (float) Payload.number(payload, "pitch", player.getLocation().getPitch())
        );
        player.teleport(location);
        reply(id, true, "Przeteleportowano " + player.getName());
    }

    private void handleWhitelist(String id, JsonObject payload, boolean add) {
        OfflinePlayer target = resolveOffline(payload);
        if (target == null) {
            reply(id, false, "Nie znaleziono gracza");
            return;
        }
        target.setWhitelisted(add);
        reply(id, true, (add ? "Dodano do whitelisty " : "Usunieto z whitelisty ") + display(target));
    }

    private void handleBroadcast(String id, JsonObject payload) {
        String text = Payload.str(payload, "message", "content", "text", "line");
        if (text.isEmpty()) {
            reply(id, false, "Pusty broadcast");
            return;
        }
        Component message = plugin.parseComponent(text);
        plugin.getServer().sendMessage(message);
        reply(id, true, "Wyslano broadcast");
    }

    private void handleInboundChat(String id, JsonObject payload) {
        String content = Payload.str(payload, "content", "message", "text");
        if (content.isEmpty()) {
            reply(id, false, "Pusta wiadomosc");
            return;
        }
        String nick = Payload.str(payload, "nick", "name", "author");
        if (nick.isEmpty()) {
            nick = "Panel";
        }
        String rank = Payload.str(payload, "rank", "GRACZ");
        Component message = Component.text("[WEB] ", NamedTextColor.AQUA)
                .append(Component.text(rank, NamedTextColor.GOLD))
                .append(Component.text(" " + nick, NamedTextColor.WHITE))
                .append(Component.text(": ", NamedTextColor.DARK_GRAY))
                .append(plugin.parseComponent(content));
        plugin.getServer().sendMessage(message);
        reply(id, true, "Wiadomosc wyslana");
    }

    private void handleMcCode(JsonObject payload) {
        boolean ok = Payload.bool(payload, "ok", Payload.bool(payload, "success", false));
        String nick = Payload.str(payload, "nick", "name");
        UUID uuid = Payload.uuid(payload);
        Player player = uuid != null ? Bukkit.getPlayer(uuid) : (nick.isEmpty() ? null : Bukkit.getPlayerExact(nick));
        if (player == null) {
            return;
        }
        if (ok) {
            String code = Payload.str(payload, "code");
            player.sendMessage(plugin.message("link-mc-code", Map.of("code", code.isEmpty() ? "?" : code)));
        } else {
            String reason = Payload.str(payload, "reason", "message", "error");
            player.sendMessage(plugin.message("link-fail", Map.of("reason", reason.isEmpty() ? "nieznany blad" : reason)));
        }
    }

    private void handleLinkResult(JsonObject payload) {
        boolean ok = Payload.bool(payload, "ok", Payload.bool(payload, "success", false));
        String nick = Payload.str(payload, "nick", "name");
        UUID uuid = Payload.uuid(payload);
        Player player = uuid != null ? Bukkit.getPlayer(uuid) : (nick.isEmpty() ? null : Bukkit.getPlayerExact(nick));
        if (player == null) {
            return;
        }
        if (ok) {
            String discord = Payload.str(payload, "discordName", "discord", "user");
            player.sendMessage(plugin.message("link-ok", Map.of("discord", discord.isEmpty() ? "Discord" : discord)));
        } else {
            String reason = Payload.str(payload, "reason", "message", "error");
            player.sendMessage(plugin.message("link-fail", Map.of("reason", reason.isEmpty() ? "nieznany blad" : reason)));
        }
    }

    private void reply(String id, boolean ok, String output) {
        if (id == null || id.isBlank()) {
            return;
        }
        JsonObject payload = new JsonObject();
        payload.addProperty("ok", ok);
        payload.addProperty("output", Payload.redact(output == null ? "" : output));
        payload.addProperty("id", id);
        send("commandResult", id, payload);
    }

    private Player resolveOnline(JsonObject payload) {
        OfflinePlayer offline = resolveOffline(payload);
        return offline == null ? null : offline.getPlayer();
    }

    private Player resolveTeleportSource(JsonObject payload) {
        UUID uuid = Payload.uuid(payload);
        if (uuid != null) {
            return Bukkit.getPlayer(uuid);
        }
        String nick = Payload.firstNonBlank(
                Payload.str(payload, "nick"),
                Payload.str(payload, "name"),
                Payload.str(payload, "player")
        );
        if (!nick.isEmpty()) {
            return Bukkit.getPlayerExact(nick);
        }
        String target = Payload.str(payload, "target");
        return target.isEmpty() ? null : Bukkit.getPlayerExact(target);
    }

    @SuppressWarnings("deprecation")
    private OfflinePlayer resolveOffline(JsonObject payload) {
        UUID uuid = Payload.uuid(payload);
        if (uuid != null) {
            return Bukkit.getOfflinePlayer(uuid);
        }
        String nick = Payload.firstNonBlank(
                Payload.str(payload, "nick"),
                Payload.str(payload, "name"),
                Payload.str(payload, "player"),
                Payload.str(payload, "target")
        );
        if (nick.isEmpty()) {
            return null;
        }
        Player exact = Bukkit.getPlayerExact(nick);
        if (exact != null) {
            return exact;
        }
        return Bukkit.getOfflinePlayer(nick);
    }

    @SuppressWarnings("deprecation")
    private static void pardonLegacyName(String name) {
        Bukkit.getBanList(BanList.Type.NAME).pardon(name);
    }

    private static String display(OfflinePlayer player) {
        return player.getName() == null ? player.getUniqueId().toString() : player.getName();
    }

    private final class Session extends WebSocketClient {
        private Session(URI uri, Map<String, String> headers) {
            super(uri, headers);
            setConnectionLostTimeout(0);
        }

        @Override
        public void onOpen(ServerHandshake handshake) {
            backoffMs = 1000;
            lastError = "brak";
            plugin.getLogger().info("Polaczono z mostem Eternal Forest.");
            JsonObject hello = new JsonObject();
            hello.addProperty("secret", plugin.getConfig().getString("bridge.secret", ""));
            hello.addProperty("version", plugin.getConfig().getString("server.version", "1.21.6"));
            hello.addProperty("plugin", plugin.getPluginMeta().getVersion());
            hello.addProperty("server", Bukkit.getName());
            BridgeClient.this.send("hello", hello);
            plugin.getServer().getScheduler().runTask(plugin, plugin::sendStatus);
        }

        @Override
        public void onMessage(String message) {
            handleIncoming(message);
        }

        @Override
        public void onClose(int code, String reason, boolean remote) {
            lastError = reason == null || reason.isBlank() ? ("kod " + code) : reason;
            plugin.getLogger().warning("Most rozlaczony (" + lastError + "). Nastepny adres...");
            if (session == this) {
                session = null;
            }
            urlIndex++;
            scheduleReconnect();
        }

        @Override
        public void onError(Exception exception) {
            lastError = exception.getMessage() == null ? exception.getClass().getSimpleName() : exception.getMessage();
            plugin.getLogger().warning("Blad mostu: " + lastError);
        }
    }
}

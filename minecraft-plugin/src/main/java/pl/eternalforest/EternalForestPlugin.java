package pl.eternalforest;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.serializer.legacy.LegacyComponentSerializer;
import net.kyori.adventure.text.minimessage.MiniMessage;
import org.bukkit.Bukkit;
import org.bukkit.command.PluginCommand;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import pl.eternalforest.bridge.BridgeClient;
import pl.eternalforest.command.EforestCommand;
import pl.eternalforest.command.LinkCommand;
import pl.eternalforest.listener.ChatListener;
import pl.eternalforest.listener.CombatListener;
import pl.eternalforest.listener.ConsoleForward;
import pl.eternalforest.listener.JoinQuit;
import pl.eternalforest.stats.RankResolver;
import pl.eternalforest.stats.StatsTracker;

import java.lang.management.ManagementFactory;
import java.lang.management.OperatingSystemMXBean;
import java.lang.reflect.Method;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.logging.Level;

public final class EternalForestPlugin extends JavaPlugin {

    private static final LegacyComponentSerializer LEGACY = LegacyComponentSerializer.legacyAmpersand();
    private static final MiniMessage MINI = MiniMessage.miniMessage();

    private BridgeClient bridge;
    private StatsTracker stats;
    private RankResolver ranks;
    private ConsoleForward consoleForward;
    private Object economy;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        stats = new StatsTracker(this);
        stats.load();
        ranks = new RankResolver(this);
        economy = resolveVaultEconomy();

        bridge = new BridgeClient(this);
        bridge.start();

        PluginCommand link = getCommand("link");
        if (link != null) {
            LinkCommand linkCommand = new LinkCommand(this);
            link.setExecutor(linkCommand);
            link.setTabCompleter(linkCommand);
        }
        PluginCommand eforest = getCommand("eforest");
        if (eforest != null) {
            EforestCommand admin = new EforestCommand(this);
            eforest.setExecutor(admin);
            eforest.setTabCompleter(admin);
        }

        getServer().getPluginManager().registerEvents(new ChatListener(this), this);
        getServer().getPluginManager().registerEvents(new JoinQuit(this), this);
        getServer().getPluginManager().registerEvents(new CombatListener(this), this);

        consoleForward = new ConsoleForward(this);
        consoleForward.attach();

        for (Player player : getServer().getOnlinePlayers()) {
            stats.startSession(player);
        }

        getServer().getScheduler().runTaskTimer(this, this::sendStatus, 40L, 60L);
        getServer().getScheduler().runTaskTimer(this, this::tickPlaytime, 1200L, 1200L);

        registerPlaceholders();
        getLogger().info("EternalForestBridge wlaczony. Most: " + bridge.endpoint());
    }

    @Override
    public void onDisable() {
        getServer().getScheduler().cancelTasks(this);
        for (Player player : getServer().getOnlinePlayers()) {
            stats.endSession(player);
        }
        if (stats != null) {
            stats.save();
        }
        if (consoleForward != null) {
            consoleForward.detach();
        }
        if (bridge != null) {
            bridge.shutdown();
        }
    }

    public BridgeClient getBridge() {
        return bridge;
    }

    public StatsTracker getStats() {
        return stats;
    }

    public RankResolver getRanks() {
        return ranks;
    }

    public void reloadBridge() {
        reloadConfig();
        ranks.refresh();
        economy = resolveVaultEconomy();
        if (bridge != null) {
            bridge.reload();
        }
    }

    public Component message(String key) {
        return message(key, Map.of());
    }

    public Component message(String key, Map<String, String> replacements) {
        String raw = getConfig().getString("messages." + key, key);
        String prefix = getConfig().getString("messages.prefix", "");
        if (!key.equals("prefix") && !raw.startsWith(prefix)) {
            raw = prefix + raw;
        }
        for (Map.Entry<String, String> entry : replacements.entrySet()) {
            raw = raw.replace("{" + entry.getKey() + "}", entry.getValue());
        }
        return parseComponent(raw);
    }

    public Component parseComponent(String raw) {
        if (raw == null || raw.isEmpty()) {
            return Component.empty();
        }
        if (raw.indexOf('<') >= 0 && raw.indexOf('>') > raw.indexOf('<')) {
            try {
                return MINI.deserialize(raw);
            } catch (Exception ignored) {
                // zwykly tekst / legacy
            }
        }
        return LEGACY.deserialize(raw);
    }

    public void sendStatus() {
        if (bridge == null || !bridge.isOpen()) {
            return;
        }
        JsonObject payload = buildStatusPayload();
        bridge.send("status", payload);
    }

    public JsonObject buildStatusPayload() {
        JsonArray players = new JsonArray();
        int pingSum = 0;
        int pingCount = 0;
        for (Player player : getServer().getOnlinePlayers()) {
            JsonObject row = new JsonObject();
            row.addProperty("uuid", player.getUniqueId().toString());
            row.addProperty("nick", player.getName());
            row.addProperty("rank", ranks.resolve(player));
            players.add(row);
            pingSum += Math.max(0, player.getPing());
            pingCount++;
        }

        Runtime runtime = Runtime.getRuntime();
        long usedMb = Math.max(0, (runtime.totalMemory() - runtime.freeMemory()) / (1024 * 1024));
        long maxMb = Math.max(usedMb, runtime.maxMemory() / (1024 * 1024));

        JsonObject payload = new JsonObject();
        payload.addProperty("playerCount", players.size());
        payload.addProperty("maxPlayers", getConfig().getInt("server.max-players", getServer().getMaxPlayers()));
        payload.addProperty("tps", currentTps());
        payload.addProperty("mspt", currentMspt());
        payload.addProperty("ramUsedMb", usedMb);
        payload.addProperty("ramMaxMb", maxMb);
        payload.addProperty("cpu", currentCpu());
        payload.addProperty("pingMs", pingCount == 0 ? 0 : pingSum / pingCount);
        payload.addProperty("version", getConfig().getString("server.version", "1.21.6"));
        payload.add("players", players);
        return payload;
    }

    public JsonObject playerSnapshot(Player player, boolean online) {
        JsonObject payload = new JsonObject();
        payload.addProperty("uuid", player.getUniqueId().toString());
        payload.addProperty("nick", player.getName());
        payload.addProperty("rank", ranks.resolve(player));
        payload.addProperty("online", online);
        payload.addProperty("playtimeMs", stats.getPlaytimeMs(player));
        payload.addProperty("kills", stats.getKills(player.getUniqueId()));
        payload.addProperty("deaths", stats.getDeaths(player.getUniqueId()));
        payload.addProperty("balance", getBalance(player));
        payload.addProperty("achievements", countAchievements(player));
        long first = player.getFirstPlayed();
        if (first > 0) {
            payload.addProperty("firstJoin", Instant.ofEpochMilli(first).toString());
        }
        return payload;
    }

    public void sendStatsSync() {
        if (bridge == null || !bridge.isOpen()) {
            return;
        }
        JsonArray players = new JsonArray();
        for (Player player : getServer().getOnlinePlayers()) {
            players.add(playerSnapshot(player, true));
        }
        JsonObject payload = new JsonObject();
        payload.add("players", players);
        bridge.send("statsSync", payload);
    }

    private void tickPlaytime() {
        stats.flushOnlinePlaytime();
        sendStatsSync();
    }

    public double currentTps() {
        try {
            double[] tps = Bukkit.getTPS();
            if (tps != null && tps.length > 0) {
                return Math.round(Math.min(20.0, tps[0]) * 100.0) / 100.0;
            }
        } catch (NoSuchMethodError ignored) {
            // nie-Paper
        }
        return 20.0;
    }

    public double currentMspt() {
        try {
            Method method = getServer().getClass().getMethod("getAverageTickTime");
            Object value = method.invoke(getServer());
            if (value instanceof Number number) {
                return Math.round(number.doubleValue() * 100.0) / 100.0;
            }
        } catch (ReflectiveOperationException | RuntimeException ignored) {
            try {
                Method method = Bukkit.class.getMethod("getAverageTickTime");
                Object value = method.invoke(null);
                if (value instanceof Number number) {
                    return Math.round(number.doubleValue() * 100.0) / 100.0;
                }
            } catch (ReflectiveOperationException ignoredToo) {
                return 50.0;
            }
        }
        return 50.0;
    }

    public double currentCpu() {
        try {
            OperatingSystemMXBean bean = ManagementFactory.getOperatingSystemMXBean();
            if (bean instanceof com.sun.management.OperatingSystemMXBean sun) {
                double process = sun.getProcessCpuLoad();
                if (process >= 0) {
                    return Math.round(process * 10000.0) / 100.0;
                }
                double system = sun.getCpuLoad();
                if (system >= 0) {
                    return Math.round(system * 10000.0) / 100.0;
                }
            }
            double load = bean.getSystemLoadAverage();
            if (load >= 0) {
                int cores = Math.max(1, bean.getAvailableProcessors());
                return Math.round(Math.min(100.0, (load / cores) * 100.0) * 100.0) / 100.0;
            }
        } catch (RuntimeException ignored) {
            // przyblizenie niedostepne
        }
        return 0.0;
    }

    public double getBalance(Player player) {
        if (economy == null) {
            return 0.0;
        }
        try {
            Object value = economy.getClass().getMethod("getBalance", org.bukkit.OfflinePlayer.class).invoke(economy, player);
            if (value instanceof Number number) {
                return number.doubleValue();
            }
        } catch (ReflectiveOperationException ignored) {
            return 0.0;
        }
        return 0.0;
    }

    public int countAchievements(Player player) {
        int count = 0;
        var iterator = Bukkit.advancementIterator();
        while (iterator.hasNext()) {
            var advancement = iterator.next();
            String key = advancement.getKey().getKey();
            if (key.startsWith("recipes/")) {
                continue;
            }
            if (player.getAdvancementProgress(advancement).isDone()) {
                count++;
            }
        }
        return count;
    }

    private Object resolveVaultEconomy() {
        if (getServer().getPluginManager().getPlugin("Vault") == null) {
            return null;
        }
        try {
            Class<?> economyClass = Class.forName("net.milkbowl.vault.economy.Economy");
            var registration = getServer().getServicesManager().getRegistration(economyClass);
            return registration == null ? null : registration.getProvider();
        } catch (ClassNotFoundException ignored) {
            return null;
        }
    }

    private void registerPlaceholders() {
        if (getServer().getPluginManager().getPlugin("PlaceholderAPI") == null) {
            return;
        }
        try {
            Class<?> expansion = Class.forName("pl.eternalforest.placeholder.EternalForestExpansion");
            Object instance = expansion.getConstructor(EternalForestPlugin.class).newInstance(this);
            expansion.getMethod("register").invoke(instance);
            getLogger().info("Zarejestrowano placeholdery PlaceholderAPI.");
        } catch (ReflectiveOperationException exception) {
            getLogger().log(Level.WARNING, "Nie udalo sie zarejestrowac PlaceholderAPI.", exception);
        }
    }

    public static String formatDuration(long untilMs) {
        if (untilMs <= 0 || untilMs == Long.MAX_VALUE) {
            return "na zawsze";
        }
        return Instant.ofEpochMilli(untilMs).toString();
    }

    public static String normalizeNick(String nick) {
        return nick == null ? "" : nick.trim();
    }

    public static boolean containsIgnoreCase(String haystack, String needle) {
        return haystack.toLowerCase(Locale.ROOT).contains(needle.toLowerCase(Locale.ROOT));
    }
}

package pl.eternalforest.stats;

import org.bukkit.Bukkit;
import org.bukkit.NamespacedKey;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.configuration.file.FileConfiguration;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.entity.Player;
import org.bukkit.persistence.PersistentDataType;
import pl.eternalforest.EternalForestPlugin;

import java.io.File;
import java.io.IOException;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.logging.Level;

public final class StatsTracker {

    private final EternalForestPlugin plugin;
    private final File file;
    private final NamespacedKey playtimeKey;
    private final Map<UUID, Long> lastFlush = new ConcurrentHashMap<>();
    private FileConfiguration yaml;
    private boolean dirty;

    public StatsTracker(EternalForestPlugin plugin) {
        this.plugin = plugin;
        this.file = new File(plugin.getDataFolder(), "stats.yml");
        this.playtimeKey = new NamespacedKey(plugin, "playtime_ms");
    }

    public void load() {
        if (!plugin.getDataFolder().exists() && !plugin.getDataFolder().mkdirs()) {
            plugin.getLogger().warning("Nie udalo sie utworzyc katalogu danych pluginu.");
        }
        if (!file.exists()) {
            yaml = new YamlConfiguration();
            yaml.createSection("players");
            save();
            return;
        }
        yaml = YamlConfiguration.loadConfiguration(file);
        if (!yaml.isConfigurationSection("players")) {
            yaml.createSection("players");
        }
    }

    public synchronized void save() {
        if (yaml == null) {
            return;
        }
        try {
            yaml.save(file);
            dirty = false;
        } catch (IOException exception) {
            plugin.getLogger().log(Level.SEVERE, "Nie udalo sie zapisac stats.yml", exception);
        }
    }

    public void startSession(Player player) {
        UUID uuid = player.getUniqueId();
        lastFlush.put(uuid, System.currentTimeMillis());
        long stored = Math.max(readYamlLong(uuid, "playtimeMs"), readPdc(player));
        writePlaytime(player, stored);
        section(uuid).set("nick", player.getName());
        dirty = true;
    }

    public void endSession(Player player) {
        flushPlayer(player.getUniqueId(), player);
        lastFlush.remove(player.getUniqueId());
        save();
    }

    public void flushOnlinePlaytime() {
        for (Player player : Bukkit.getOnlinePlayers()) {
            flushPlayer(player.getUniqueId(), player);
        }
        if (dirty) {
            save();
        }
    }

    public long getPlaytimeMs(Player player) {
        long stored = Math.max(readYamlLong(player.getUniqueId(), "playtimeMs"), readPdc(player));
        Long last = lastFlush.get(player.getUniqueId());
        if (last != null) {
            stored += Math.max(0L, System.currentTimeMillis() - last);
        }
        return stored;
    }

    public long getPlaytimeMs(UUID uuid) {
        Player online = Bukkit.getPlayer(uuid);
        if (online != null) {
            return getPlaytimeMs(online);
        }
        return readYamlLong(uuid, "playtimeMs");
    }

    public int getKills(UUID uuid) {
        return (int) readYamlLong(uuid, "kills");
    }

    public int getDeaths(UUID uuid) {
        return (int) readYamlLong(uuid, "deaths");
    }

    public void addKill(UUID uuid) {
        section(uuid).set("kills", getKills(uuid) + 1);
        dirty = true;
    }

    public void addDeath(UUID uuid) {
        section(uuid).set("deaths", getDeaths(uuid) + 1);
        dirty = true;
    }

    public boolean isMuted(UUID uuid) {
        long until = readYamlLong(uuid, "mutedUntil");
        if (until <= 0) {
            return false;
        }
        if (until != Long.MAX_VALUE && until <= System.currentTimeMillis()) {
            unmute(uuid);
            return false;
        }
        return true;
    }

    public String getMuteReason(UUID uuid) {
        String reason = section(uuid).getString("muteReason", "");
        return reason == null || reason.isBlank() ? "brak powodu" : reason;
    }

    public long getMutedUntil(UUID uuid) {
        return readYamlLong(uuid, "mutedUntil");
    }

    public void mute(UUID uuid, Long durationMs, String reason) {
        long until;
        if (durationMs == null || durationMs < 0) {
            until = Long.MAX_VALUE;
        } else if (durationMs == 0L) {
            unmute(uuid);
            return;
        } else {
            until = System.currentTimeMillis() + durationMs;
        }
        ConfigurationSection section = section(uuid);
        section.set("mutedUntil", until);
        section.set("muteReason", reason == null || reason.isBlank() ? "wyciszenie z panelu" : reason);
        dirty = true;
        save();
    }

    public void unmute(UUID uuid) {
        ConfigurationSection section = section(uuid);
        section.set("mutedUntil", 0L);
        section.set("muteReason", "");
        dirty = true;
        save();
    }

    private void flushPlayer(UUID uuid, Player player) {
        Long last = lastFlush.get(uuid);
        if (last == null) {
            return;
        }
        long now = System.currentTimeMillis();
        long delta = now - last;
        lastFlush.put(uuid, now);
        if (delta <= 0) {
            return;
        }
        long total = Math.max(readYamlLong(uuid, "playtimeMs"), player != null ? readPdc(player) : 0L) + delta;
        if (player != null) {
            writePlaytime(player, total);
        } else {
            section(uuid).set("playtimeMs", total);
            dirty = true;
        }
    }

    private void writePlaytime(Player player, long playtimeMs) {
        section(player.getUniqueId()).set("playtimeMs", playtimeMs);
        section(player.getUniqueId()).set("nick", player.getName());
        player.getPersistentDataContainer().set(playtimeKey, PersistentDataType.LONG, playtimeMs);
        dirty = true;
    }

    private long readPdc(Player player) {
        Long value = player.getPersistentDataContainer().get(playtimeKey, PersistentDataType.LONG);
        return value == null ? 0L : Math.max(0L, value);
    }

    private long readYamlLong(UUID uuid, String key) {
        return section(uuid).getLong(key, 0L);
    }

    private ConfigurationSection section(UUID uuid) {
        String path = "players." + uuid;
        ConfigurationSection section = yaml.getConfigurationSection(path);
        if (section == null) {
            section = yaml.createSection(path);
        }
        return section;
    }
}

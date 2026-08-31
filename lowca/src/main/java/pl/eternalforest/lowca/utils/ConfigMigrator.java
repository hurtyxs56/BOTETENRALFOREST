package pl.eternalforest.lowca.utils;

import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.configuration.file.FileConfiguration;
import org.bukkit.configuration.file.YamlConfiguration;
import pl.eternalforest.lowca.LowcaPlugin;

import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

public final class ConfigMigrator {
    private ConfigMigrator() {
    }

    public static int apply(LowcaPlugin plugin) {
        plugin.saveDefaultConfig();
        plugin.reloadConfig();
        FileConfiguration current = plugin.getConfig();
        FileConfiguration defaults = loadDefaults(plugin);
        if (defaults == null) {
            return 0;
        }
        current.setDefaults(defaults);
        int added = mergeMissing(current, defaults, "");
        added += migrateDuelLocations(current, defaults);
        added += migrateKaucjaToKits(current, defaults);
        if (added > 0) {
            plugin.saveConfig();
            plugin.reloadConfig();
        }
        return added;
    }

    private static FileConfiguration loadDefaults(LowcaPlugin plugin) {
        InputStream stream = plugin.getResource("config.yml");
        if (stream == null) {
            return null;
        }
        return YamlConfiguration.loadConfiguration(new InputStreamReader(stream, StandardCharsets.UTF_8));
    }

    private static int mergeMissing(FileConfiguration current, ConfigurationSection defaults, String path) {
        int added = 0;
        for (String key : defaults.getKeys(false)) {
            String full = path.isEmpty() ? key : path + "." + key;
            if (!current.contains(full, true)) {
                current.set(full, defaults.get(key));
                added++;
                continue;
            }
            if (defaults.isConfigurationSection(key) && current.isConfigurationSection(full)) {
                added += mergeMissing(current, defaults.getConfigurationSection(key), full);
            }
        }
        return added;
    }

    private static int migrateDuelLocations(FileConfiguration current, FileConfiguration defaults) {
        boolean missingLobby = !current.contains("duel.lobby.x");
        boolean placeholderArena = "world".equalsIgnoreCase(current.getString("duel.arena.world", "world"))
                && current.getDouble("duel.arena.player1.x", 0.5) == 0.5
                && current.getDouble("duel.arena.player1.y", 64.0) == 64.0;
        boolean disabled = !current.getBoolean("duel.arena.enabled", false);
        if (!missingLobby && !placeholderArena && !disabled) {
            return 0;
        }
        copy(current, defaults, "duel.refund-on-leave-area");
        copy(current, defaults, "duel.refund-on-quit");
        copy(current, defaults, "duel.forfeit-on-quit");
        copy(current, defaults, "duel.lobby");
        copy(current, defaults, "duel.arena");
        copy(current, defaults, "messages.duel-lobby-tp");
        copy(current, defaults, "messages.duel-arena-tp");
        copy(current, defaults, "messages.duel-left-area");
        copy(current, defaults, "messages.duel-unconfirmed-refund");
        copy(current, defaults, "messages.duel-opponent-poor");
        return 1;
    }

    private static int migrateKaucjaToKits(FileConfiguration current, FileConfiguration defaults) {
        int changed = 0;
        if (current.contains("gui.hunter.items.kaucja")) {
            current.set("gui.hunter.items.kaucja", null);
            copy(current, defaults, "gui.hunter.items.kits");
            changed++;
        }
        if (current.contains("gui.kaucja")) {
            current.set("gui.kaucja", null);
            changed++;
        }
        if (current.contains("kill-bail")) {
            current.set("kill-bail", null);
            changed++;
        }
        if (current.contains("duel.kits.diamond-name") && !current.contains("duel.kits.diamond.name")) {
            current.set("duel.kits.diamond.name", current.getString("duel.kits.diamond-name", "Diament"));
            current.set("duel.kits.netherite.name", current.getString("duel.kits.netherite-name", "Netherite"));
            current.set("duel.kits.netherite.extra", current.getDouble("duel.kits.netherite-extra", 20_000));
            current.set("duel.kits.diamond-name", null);
            current.set("duel.kits.netherite-name", null);
            current.set("duel.kits.netherite-extra", null);
            changed++;
        }
        if (!current.contains("gui.kits")) {
            copy(current, defaults, "gui.kits");
            changed++;
        }
        if (!current.contains("gui.kit-editor")) {
            copy(current, defaults, "gui.kit-editor");
            changed++;
        }
        if (!current.contains("messages.kit-selected")) {
            copy(current, defaults, "messages.kit-selected");
            copy(current, defaults, "messages.kit-saved");
            changed++;
        }
        if (current.contains("messages.kaucja-prompt")) {
            current.set("messages.kaucja-prompt", null);
            current.set("messages.kaucja-button", null);
            current.set("messages.kaucja-paid", null);
            current.set("messages.kaucja-paid-multi", null);
            current.set("messages.kaucja-none", null);
            current.set("messages.kaucja-no-money", null);
            current.set("messages.price-set", null);
            current.set("receipt.service-kaucja", null);
            changed++;
        }
        String usage = current.getString("messages.admin-usage", "");
        if (usage.contains("setprice") && defaults.contains("messages.admin-usage")) {
            current.set("messages.admin-usage", defaults.get("messages.admin-usage"));
            changed++;
        }
        return changed;
    }

    private static void copy(FileConfiguration current, FileConfiguration defaults, String path) {
        if (defaults.contains(path)) {
            current.set(path, defaults.get(path));
        }
    }
}

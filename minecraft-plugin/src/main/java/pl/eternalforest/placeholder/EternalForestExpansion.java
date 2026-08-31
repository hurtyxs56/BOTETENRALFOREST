package pl.eternalforest.placeholder;

import me.clip.placeholderapi.expansion.PlaceholderExpansion;
import org.bukkit.entity.Player;
import org.jetbrains.annotations.NotNull;
import org.jetbrains.annotations.Nullable;
import pl.eternalforest.EternalForestPlugin;

public final class EternalForestExpansion extends PlaceholderExpansion {

    private final EternalForestPlugin plugin;

    public EternalForestExpansion(EternalForestPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public @NotNull String getIdentifier() {
        return "eternalforest";
    }

    @Override
    public @NotNull String getAuthor() {
        return "EternalForest";
    }

    @Override
    public @NotNull String getVersion() {
        return plugin.getPluginMeta().getVersion();
    }

    @Override
    public boolean persist() {
        return true;
    }

    @Override
    public boolean canRegister() {
        return true;
    }

    @Override
    public @Nullable String onPlaceholderRequest(Player player, @NotNull String params) {
        if (player == null) {
            return "";
        }
        return switch (params.toLowerCase()) {
            case "rank" -> plugin.getRanks().resolve(player);
            case "kills" -> String.valueOf(plugin.getStats().getKills(player.getUniqueId()));
            case "deaths" -> String.valueOf(plugin.getStats().getDeaths(player.getUniqueId()));
            case "playtime" -> String.valueOf(plugin.getStats().getPlaytimeMs(player));
            case "playtime_hours" -> String.valueOf(plugin.getStats().getPlaytimeMs(player) / 3_600_000L);
            case "muted" -> plugin.getStats().isMuted(player.getUniqueId()) ? "tak" : "nie";
            case "balance" -> String.valueOf(plugin.getBalance(player));
            default -> null;
        };
    }
}

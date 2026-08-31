package pl.eternalforest.lowca.placeholder;

import me.clip.placeholderapi.expansion.PlaceholderExpansion;
import org.bukkit.OfflinePlayer;
import org.jetbrains.annotations.NotNull;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.database.Database;

public final class LowcaExpansion extends PlaceholderExpansion {
    private final LowcaPlugin plugin;

    public LowcaExpansion(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public @NotNull String getIdentifier() {
        return "lowca";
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
    public String onRequest(OfflinePlayer player, @NotNull String params) {
        if (player == null) {
            return "";
        }
        Database.PlayerStats stats = plugin.database().loadStats(player.getUniqueId(), player.getName());
        return switch (params.toLowerCase()) {
            case "unpaid_kills" -> "0";
            case "bounty" -> plugin.money(plugin.bounties().activeTotal(player.getUniqueId()));
            case "bounty_raw" -> String.valueOf(plugin.bounties().activeTotal(player.getUniqueId()));
            case "duels_won" -> String.valueOf(stats.duelsWon());
            case "duels_lost" -> String.valueOf(stats.duelsLost());
            case "kills" -> String.valueOf(stats.kills());
            case "kills_paid" -> String.valueOf(stats.killsPaid());
            case "bounties_placed" -> String.valueOf(stats.bountiesPlaced());
            case "bounties_claimed" -> String.valueOf(stats.bountiesClaimed());
            case "money_spent" -> plugin.money(stats.moneySpent());
            case "money_earned" -> plugin.money(stats.moneyEarned());
            default -> null;
        };
    }
}

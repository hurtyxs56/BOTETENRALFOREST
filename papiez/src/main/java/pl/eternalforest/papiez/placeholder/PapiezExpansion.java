package pl.eternalforest.papiez.placeholder;

import me.clip.placeholderapi.expansion.PlaceholderExpansion;
import org.bukkit.OfflinePlayer;
import org.jetbrains.annotations.NotNull;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.util.WarsawTime;

public final class PapiezExpansion extends PlaceholderExpansion {
    private final PapiezPlugin plugin;

    public PapiezExpansion(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public @NotNull String getIdentifier() {
        return "papiez";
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
        return switch (params.toLowerCase()) {
            case "keys_today", "thrown" -> String.valueOf(plugin.data().thrown());
            case "keys_planned", "planned" -> String.valueOf(plugin.data().planned());
            case "keys_display" -> plugin.data().thrown() + "/" + plugin.data().planned();
            case "status" -> plugin.events().running() ? plugin.events().phase().name() : "IDLE";
            case "next" -> WarsawTime.nextStartLabel(plugin);
            default -> null;
        };
    }
}

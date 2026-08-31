package pl.eternalforest.lowca.utils;

import org.bukkit.entity.Player;
import pl.eternalforest.lowca.LowcaPlugin;

public final class Sounds {
    private Sounds() {
    }

    public static void play(LowcaPlugin plugin, Player player, String configKey) {
        if (player == null || !player.isOnline()) {
            return;
        }
        String sound = plugin.getConfig().getString("sounds." + configKey, "");
        if (sound == null || sound.isBlank()) {
            return;
        }
        player.playSound(player.getLocation(), sound, 1.0f, 1.0f);
    }
}

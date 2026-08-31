package pl.eternalforest.lowca.listeners;

import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerQuitEvent;
import pl.eternalforest.lowca.LowcaPlugin;

public final class PlayerSafetyListener implements Listener {
    private final LowcaPlugin plugin;

    public PlayerSafetyListener(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    @EventHandler
    public void onQuit(PlayerQuitEvent event) {
        plugin.cooldowns().clear(event.getPlayer().getUniqueId());
    }
}

package pl.eternalforest.listener;

import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerJoinEvent;
import org.bukkit.event.player.PlayerQuitEvent;
import pl.eternalforest.EternalForestPlugin;

public final class JoinQuit implements Listener {

    private final EternalForestPlugin plugin;

    public JoinQuit(EternalForestPlugin plugin) {
        this.plugin = plugin;
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onJoin(PlayerJoinEvent event) {
        Player player = event.getPlayer();
        plugin.getStats().startSession(player);
        plugin.getBridge().send("playerJoin", plugin.playerSnapshot(player, true));
        player.sendMessage(plugin.message("verify-hint"));
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onQuit(PlayerQuitEvent event) {
        Player player = event.getPlayer();
        plugin.getStats().endSession(player);
        plugin.getBridge().send("playerQuit", plugin.playerSnapshot(player, false));
    }
}

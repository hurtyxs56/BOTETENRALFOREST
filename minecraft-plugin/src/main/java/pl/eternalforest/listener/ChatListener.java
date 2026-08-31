package pl.eternalforest.listener;

import com.google.gson.JsonObject;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.AsyncPlayerChatEvent;
import pl.eternalforest.EternalForestPlugin;

import java.util.Map;

public final class ChatListener implements Listener {

    private final EternalForestPlugin plugin;

    public ChatListener(EternalForestPlugin plugin) {
        this.plugin = plugin;
    }

    @SuppressWarnings("deprecation")
    @EventHandler(priority = EventPriority.LOW, ignoreCancelled = true)
    public void onMutedChat(AsyncPlayerChatEvent event) {
        Player player = event.getPlayer();
        if (!plugin.getStats().isMuted(player.getUniqueId())) {
            return;
        }
        event.setCancelled(true);
        player.sendMessage(plugin.message("muted", Map.of(
                "reason", plugin.getStats().getMuteReason(player.getUniqueId())
        )));
        long until = plugin.getStats().getMutedUntil(player.getUniqueId());
        if (until > 0) {
            player.sendMessage(plugin.message("muted-until", Map.of(
                    "until", EternalForestPlugin.formatDuration(until)
            )));
        }
    }

    @SuppressWarnings("deprecation")
    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onChatForward(AsyncPlayerChatEvent event) {
        Player player = event.getPlayer();
        JsonObject payload = new JsonObject();
        payload.addProperty("uuid", player.getUniqueId().toString());
        payload.addProperty("nick", player.getName());
        payload.addProperty("rank", plugin.getRanks().resolve(player));
        payload.addProperty("content", event.getMessage());
        plugin.getBridge().send("chat", payload);
    }
}

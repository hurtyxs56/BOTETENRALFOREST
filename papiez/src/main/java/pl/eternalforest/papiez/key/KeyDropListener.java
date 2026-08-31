package pl.eternalforest.papiez.key;

import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerDropItemEvent;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.event.EventPhase;

public final class KeyDropListener implements Listener {
    private final PapiezPlugin plugin;

    public KeyDropListener(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onDrop(PlayerDropItemEvent event) {
        Player player = event.getPlayer();
        if (!plugin.items().isKey(event.getItemDrop().getItemStack())) {
            return;
        }
        if (!plugin.events().running() || plugin.events().phase() != EventPhase.THROWING) {
            return;
        }
        if (!plugin.getConfig().getBoolean("keys.throwing-enabled", true)) {
            return;
        }
        if (!plugin.events().isPopePlayer(player)) {
            return;
        }
        int remaining = plugin.data().planned() - plugin.data().thrown();
        if (remaining <= 0) {
            return;
        }
        int amount = Math.max(1, event.getItemDrop().getItemStack().getAmount());
        int counted = Math.min(amount, remaining);
        if (counted < amount) {
            event.getItemDrop().getItemStack().setAmount(counted);
        }
        plugin.keys().throwFromPlayer(player, event.getItemDrop());
        plugin.events().onKeyThrown(counted);
    }
}

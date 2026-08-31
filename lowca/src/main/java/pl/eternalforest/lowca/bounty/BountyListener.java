package pl.eternalforest.lowca.bounty;

import net.kyori.adventure.text.Component;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.entity.PlayerDeathEvent;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.utils.Sounds;

import java.util.Map;

public final class BountyListener implements Listener {
    private final LowcaPlugin plugin;

    public BountyListener(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onDeath(PlayerDeathEvent event) {
        Player victim = event.getEntity();
        Player killer = victim.getKiller();
        if (killer == null || killer.equals(victim)) {
            return;
        }
        if (plugin.duels().isDueling(victim.getUniqueId()) || plugin.duels().isDueling(killer.getUniqueId())) {
            return;
        }
        BountyManager.ClaimResult result = plugin.bounties().claim(killer, victim);
        if (!result.paid()) {
            return;
        }
        Component message = plugin.messages().componentNoPrefix("bounty-claimed", Map.of(
                "killer", killer.getName(),
                "target", victim.getName(),
                "amount", plugin.money(result.amount())
        ));
        if (plugin.getConfig().getBoolean("bounty.broadcast", true)) {
            plugin.getServer().broadcast(message);
        } else {
            killer.sendMessage(message);
        }
        Sounds.play(plugin, killer, "bounty");
    }
}

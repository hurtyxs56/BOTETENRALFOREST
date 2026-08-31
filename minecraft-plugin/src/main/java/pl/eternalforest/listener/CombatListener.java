package pl.eternalforest.listener;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.entity.EntityDeathEvent;
import pl.eternalforest.EternalForestPlugin;

public final class CombatListener implements Listener {

    private final EternalForestPlugin plugin;

    public CombatListener(EternalForestPlugin plugin) {
        this.plugin = plugin;
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onEntityDeath(EntityDeathEvent event) {
        if (!(event.getEntity() instanceof Player victim)) {
            return;
        }
        plugin.getStats().addDeath(victim.getUniqueId());
        Player killer = victim.getKiller();
        if (killer != null && !killer.getUniqueId().equals(victim.getUniqueId())) {
            plugin.getStats().addKill(killer.getUniqueId());
        }
        if (!plugin.getBridge().isOpen()) {
            return;
        }
        JsonArray players = new JsonArray();
        players.add(plugin.playerSnapshot(victim, true));
        if (killer != null && !killer.getUniqueId().equals(victim.getUniqueId())) {
            players.add(plugin.playerSnapshot(killer, true));
        }
        JsonObject payload = new JsonObject();
        payload.add("players", players);
        plugin.getBridge().send("statsSync", payload);
    }
}

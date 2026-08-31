package pl.eternalforest.lowca.duel;

import org.bukkit.Location;
import org.bukkit.entity.Player;
import org.bukkit.entity.Projectile;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.entity.EntityDamageByEntityEvent;
import org.bukkit.event.entity.PlayerDeathEvent;
import org.bukkit.event.player.PlayerMoveEvent;
import org.bukkit.event.player.PlayerQuitEvent;
import org.bukkit.event.player.PlayerTeleportEvent;
import pl.eternalforest.lowca.LowcaPlugin;

public final class DuelListener implements Listener {
    private final LowcaPlugin plugin;

    public DuelListener(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    @EventHandler(priority = EventPriority.HIGHEST, ignoreCancelled = true)
    public void onDamage(EntityDamageByEntityEvent event) {
        if (!(event.getEntity() instanceof Player victim)) {
            return;
        }
        Player damager = damager(event);
        if (damager == null) {
            return;
        }
        DuelSession victimSession = plugin.duels().sessionOf(victim.getUniqueId());
        DuelSession damagerSession = plugin.duels().sessionOf(damager.getUniqueId());
        if (victimSession == null && damagerSession == null) {
            return;
        }
        if (victimSession == null || damagerSession == null || victimSession != damagerSession) {
            event.setCancelled(true);
            return;
        }
        if (victimSession.state() != DuelSession.State.FIGHTING) {
            event.setCancelled(true);
        }
    }

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onDeath(PlayerDeathEvent event) {
        Player victim = event.getEntity();
        DuelSession session = plugin.duels().sessionOf(victim.getUniqueId());
        if (session == null || session.ended()) {
            return;
        }
        event.setKeepInventory(true);
        event.getDrops().clear();
        if (plugin.getConfig().getBoolean("duel.keep-exp", true)) {
            event.setKeepLevel(true);
            event.setDroppedExp(0);
        }
        Player winner = session.opponent(victim);
        if (winner == null) {
            plugin.duels().draw(session);
            return;
        }
        plugin.duels().win(session, winner, victim, "completed");
    }

    @EventHandler
    public void onQuit(PlayerQuitEvent event) {
        plugin.duels().forfeit(event.getPlayer());
    }

    @EventHandler(ignoreCancelled = true)
    public void onMove(PlayerMoveEvent event) {
        Location to = event.getTo();
        if (to == null || sameBlock(event.getFrom(), to)) {
            return;
        }
        Player player = event.getPlayer();
        DuelSession session = plugin.duels().sessionOf(player.getUniqueId());
        if (session != null && session.state() == DuelSession.State.COUNTDOWN
                && plugin.getConfig().getBoolean("duel.freeze-during-countdown", true)) {
            event.setTo(event.getFrom());
            return;
        }
        if (plugin.duels().shouldIgnoreLeave(player.getUniqueId())) {
            return;
        }
        if (!plugin.getConfig().getBoolean("duel.refund-on-leave-area", true)) {
            return;
        }
        if (plugin.duels().inviteOf(player.getUniqueId()) == null && session == null) {
            return;
        }
        if (!plugin.duels().isInAllowedArea(player, to)) {
            plugin.duels().leaveArea(player);
        }
    }

    @EventHandler(ignoreCancelled = true)
    public void onTeleport(PlayerTeleportEvent event) {
        if (event.getCause() == PlayerTeleportEvent.TeleportCause.PLUGIN
                || event.getCause() == PlayerTeleportEvent.TeleportCause.UNKNOWN) {
            return;
        }
        Player player = event.getPlayer();
        if (plugin.duels().sessionOf(player.getUniqueId()) == null
                && plugin.duels().inviteOf(player.getUniqueId()) == null) {
            return;
        }
        if (plugin.duels().shouldIgnoreLeave(player.getUniqueId())) {
            return;
        }
        Location to = event.getTo();
        if (to != null && plugin.getConfig().getBoolean("duel.refund-on-leave-area", true)
                && !plugin.duels().isInAllowedArea(player, to)) {
            plugin.duels().leaveArea(player);
        }
    }

    private boolean sameBlock(Location from, Location to) {
        return from.getBlockX() == to.getBlockX()
                && from.getBlockY() == to.getBlockY()
                && from.getBlockZ() == to.getBlockZ();
    }

    private Player damager(EntityDamageByEntityEvent event) {
        if (event.getDamager() instanceof Player player) {
            return player;
        }
        if (event.getDamager() instanceof Projectile projectile && projectile.getShooter() instanceof Player player) {
            return player;
        }
        return null;
    }
}

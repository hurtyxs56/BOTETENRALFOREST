package pl.eternalforest.papiez.chest;

import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.block.Action;
import org.bukkit.event.player.PlayerInteractEntityEvent;
import org.bukkit.event.player.PlayerInteractEvent;
import org.bukkit.inventory.EquipmentSlot;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.util.Effects;

public final class ChestListener implements Listener {
    private final PapiezPlugin plugin;

    public ChestListener(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = false)
    public void onInteract(PlayerInteractEvent event) {
        if (event.getHand() != EquipmentSlot.HAND) {
            return;
        }
        Player player = event.getPlayer();
        if (plugin.items().isChest(player.getInventory().getItemInMainHand())
                && (event.getAction() == Action.RIGHT_CLICK_BLOCK)) {
            event.setCancelled(true);
            if (plugin.getConfig().getBoolean("chest.place-shift-only", false) && !player.isSneaking()) {
                tryOpenInventory(player);
                return;
            }
            Block block = event.getClickedBlock();
            if (block == null) {
                return;
            }
            BlockFace face = event.getBlockFace();
            plugin.chests().place(block.getRelative(face).getLocation());
            if (plugin.getConfig().getBoolean("chest.consume-chest-item", true)) {
                player.getInventory().getItemInMainHand().setAmount(player.getInventory().getItemInMainHand().getAmount() - 1);
            }
            plugin.messages().send(player, "chest-placed");
            Effects.playSound(plugin, player.getLocation(), "sounds.chest-open");
            return;
        }
        if (plugin.items().isChest(player.getInventory().getItemInMainHand())
                && event.getAction() == Action.RIGHT_CLICK_AIR) {
            event.setCancelled(true);
            tryOpenInventory(player);
        }
    }

    @EventHandler(priority = EventPriority.HIGH, ignoreCancelled = true)
    public void onEntity(PlayerInteractEntityEvent event) {
        if (event.getHand() != EquipmentSlot.HAND) {
            return;
        }
        PlacedChest chest = plugin.chests().byEntity(event.getRightClicked().getUniqueId());
        if (chest == null) {
            return;
        }
        event.setCancelled(true);
        openPlaced(event.getPlayer(), chest);
    }

    private void tryOpenInventory(Player player) {
        if (!player.hasPermission("papiez.use") && !player.hasPermission("papiez.admin")) {
            plugin.messages().send(player, "no-permission");
            return;
        }
        if (!plugin.chests().hasKey(player)) {
            plugin.messages().send(player, "need-key");
            return;
        }
        if (plugin.chests().isOpening(player.getUniqueId())) {
            plugin.messages().send(player, "chest-busy");
            return;
        }
        if (!plugin.chests().takeKey(player)) {
            plugin.messages().send(player, "need-key");
            return;
        }
        plugin.chests().takeChestItem(player);
        plugin.guis().openCrate(player, null);
    }

    private void openPlaced(Player player, PlacedChest chest) {
        if (!player.hasPermission("papiez.use") && !player.hasPermission("papiez.admin")) {
            plugin.messages().send(player, "no-permission");
            return;
        }
        if (!plugin.chests().hasKey(player)) {
            plugin.messages().send(player, "need-key");
            return;
        }
        if (plugin.chests().isOpening(player.getUniqueId())) {
            plugin.messages().send(player, "chest-busy");
            return;
        }
        if (!plugin.chests().takeKey(player)) {
            plugin.messages().send(player, "need-key");
            return;
        }
        chest.animateOpen(plugin);
        Effects.playSound(plugin, chest.location(), "sounds.chest-open");
        Effects.spawn(plugin, chest.location().clone().add(0, 0.8, 0), "particles.chest-open");
        plugin.guis().openCrate(player, chest);
    }
}

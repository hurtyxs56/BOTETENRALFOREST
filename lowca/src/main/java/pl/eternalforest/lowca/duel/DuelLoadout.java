package pl.eternalforest.lowca.duel;

import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.PlayerInventory;
import pl.eternalforest.lowca.LowcaPlugin;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

public final class DuelLoadout {
    private final LowcaPlugin plugin;
    private final Map<UUID, Snapshot> snapshots = new HashMap<>();

    public DuelLoadout(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    public void capture(Player player) {
        PlayerInventory inventory = player.getInventory();
        snapshots.put(player.getUniqueId(), new Snapshot(
                cloneAll(inventory.getStorageContents()),
                cloneAll(inventory.getArmorContents()),
                cloneOne(inventory.getItemInOffHand()),
                player.getLevel(),
                player.getExp()
        ));
    }

    public void apply(Player player, DuelKit kit) {
        plugin.kits().apply(player, kit);
    }

    public void restore(Player player) {
        Snapshot snapshot = snapshots.remove(player.getUniqueId());
        if (snapshot == null) {
            return;
        }
        PlayerInventory inventory = player.getInventory();
        inventory.clear();
        inventory.setStorageContents(snapshot.storage());
        inventory.setArmorContents(snapshot.armor());
        inventory.setItemInOffHand(snapshot.offhand());
        player.setLevel(snapshot.level());
        player.setExp(snapshot.exp());
        player.updateInventory();
    }

    public void drop(UUID playerId) {
        snapshots.remove(playerId);
    }

    private static ItemStack[] cloneAll(ItemStack[] items) {
        ItemStack[] copy = new ItemStack[items.length];
        for (int i = 0; i < items.length; i++) {
            copy[i] = cloneOne(items[i]);
        }
        return copy;
    }

    private static ItemStack cloneOne(ItemStack item) {
        return item == null ? null : item.clone();
    }

    private record Snapshot(ItemStack[] storage, ItemStack[] armor, ItemStack offhand, int level, float exp) {
    }
}

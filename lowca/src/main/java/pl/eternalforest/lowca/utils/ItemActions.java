package pl.eternalforest.lowca.utils;

import org.bukkit.NamespacedKey;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.meta.ItemMeta;
import org.bukkit.persistence.PersistentDataType;
import pl.eternalforest.lowca.LowcaPlugin;

public final class ItemActions {
    private final NamespacedKey actionKey;
    private final NamespacedKey dataKey;

    public ItemActions(LowcaPlugin plugin) {
        this.actionKey = new NamespacedKey(plugin, "action");
        this.dataKey = new NamespacedKey(plugin, "data");
    }

    public ItemStack tag(ItemStack item, String action, String data) {
        ItemMeta meta = item.getItemMeta();
        if (meta == null) {
            return item;
        }
        meta.getPersistentDataContainer().set(actionKey, PersistentDataType.STRING, action);
        if (data != null) {
            meta.getPersistentDataContainer().set(dataKey, PersistentDataType.STRING, data);
        }
        item.setItemMeta(meta);
        return item;
    }

    public String action(ItemStack item) {
        if (item == null || !item.hasItemMeta()) {
            return null;
        }
        return item.getItemMeta().getPersistentDataContainer().get(actionKey, PersistentDataType.STRING);
    }

    public String data(ItemStack item) {
        if (item == null || !item.hasItemMeta()) {
            return null;
        }
        return item.getItemMeta().getPersistentDataContainer().get(dataKey, PersistentDataType.STRING);
    }
}

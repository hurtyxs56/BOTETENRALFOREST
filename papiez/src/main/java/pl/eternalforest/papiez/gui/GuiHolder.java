package pl.eternalforest.papiez.gui;

import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.InventoryHolder;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

public final class GuiHolder implements InventoryHolder {
    private final String id;
    private final Map<String, String> data = new HashMap<>();
    private Inventory inventory;

    public GuiHolder(String id) {
        this.id = id;
    }

    public String id() {
        return id;
    }

    public GuiHolder put(String key, String value) {
        data.put(key, value);
        return this;
    }

    public String get(String key) {
        return data.get(key);
    }

    public UUID uuid(String key) {
        String value = data.get(key);
        return value == null ? null : UUID.fromString(value);
    }

    public void inventory(Inventory inventory) {
        this.inventory = inventory;
    }

    @Override
    public Inventory getInventory() {
        return inventory;
    }
}

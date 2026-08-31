package pl.eternalforest.lowca.gui;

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

    public GuiHolder put(String key, UUID value) {
        data.put(key, value.toString());
        return this;
    }

    public String get(String key) {
        return data.get(key);
    }

    public UUID uuid(String key) {
        String value = data.get(key);
        return value == null ? null : UUID.fromString(value);
    }

    public double number(String key, double fallback) {
        try {
            String value = data.get(key);
            return value == null ? fallback : Double.parseDouble(value);
        } catch (NumberFormatException exception) {
            return fallback;
        }
    }

    public int integer(String key, int fallback) {
        try {
            String value = data.get(key);
            return value == null ? fallback : Integer.parseInt(value);
        } catch (NumberFormatException exception) {
            return fallback;
        }
    }

    public void inventory(Inventory inventory) {
        this.inventory = inventory;
    }

    @Override
    public Inventory getInventory() {
        return inventory;
    }
}

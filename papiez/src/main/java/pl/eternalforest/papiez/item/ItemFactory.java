package pl.eternalforest.papiez.item;

import net.kyori.adventure.text.format.TextDecoration;
import org.bukkit.Material;
import org.bukkit.NamespacedKey;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.inventory.ItemFlag;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.meta.ItemMeta;
import org.bukkit.inventory.meta.components.CustomModelDataComponent;
import org.bukkit.persistence.PersistentDataType;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.util.Text;

import java.util.List;
import java.util.Locale;
import java.util.Map;

public final class ItemFactory {
    public static final String KEY_ID = "pope_key";
    public static final String CHEST_ID = "pope_chest";

    private final PapiezPlugin plugin;

    public ItemFactory(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    public ItemStack key(int amount) {
        return custom("key", KEY_ID, Math.max(1, amount));
    }

    public ItemStack chest(int amount) {
        return custom("chest", CHEST_ID, Math.max(1, amount));
    }

    public ItemStack displayModel(String configModelPath, Material fallback) {
        ItemStack item = new ItemStack(fallback);
        item.editMeta(meta -> applyModel(meta, plugin.getConfig().getString(configModelPath, "")));
        return item;
    }

    public boolean isKey(ItemStack stack) {
        return hasId(stack, KEY_ID);
    }

    public boolean isChest(ItemStack stack) {
        return hasId(stack, CHEST_ID);
    }

    public boolean hasId(ItemStack stack, String id) {
        if (stack == null || stack.getType().isAir() || !stack.hasItemMeta()) {
            return false;
        }
        String stored = stack.getItemMeta().getPersistentDataContainer().get(plugin.itemIdKey(), PersistentDataType.STRING);
        return id.equals(stored);
    }

    private ItemStack custom(String sectionName, String id, int amount) {
        ConfigurationSection section = plugin.getConfig().getConfigurationSection("items." + sectionName);
        Material material = material(section == null ? null : section.getString("material"), Material.GOLD_NUGGET);
        ItemStack item = new ItemStack(material, amount);
        item.editMeta(meta -> {
            String name = section == null ? "&6Przedmiot Papieża" : section.getString("name", "&6Przedmiot Papieża");
            meta.displayName(Text.itemName(name));
            List<String> lore = section == null ? List.of() : section.getStringList("lore");
            meta.lore(Text.parseLines(lore, Map.of()));
            boolean glow = section != null && section.getBoolean("glow", true);
            if (glow) {
                meta.setEnchantmentGlintOverride(true);
            }
            applyModel(meta, section == null ? "" : section.getString("item-model", ""));
            int cmd = section == null ? 2137 : section.getInt("custom-model-data", 2137);
            CustomModelDataComponent component = meta.getCustomModelDataComponent();
            component.setFloats(List.of((float) cmd));
            component.setStrings(List.of(id));
            meta.setCustomModelDataComponent(component);
            int max = section == null ? 16 : section.getInt("max-stack", 16);
            meta.setMaxStackSize(Math.clamp(max, 1, 99));
            meta.addItemFlags(ItemFlag.HIDE_ATTRIBUTES, ItemFlag.HIDE_ENCHANTS);
            meta.getPersistentDataContainer().set(plugin.itemIdKey(), PersistentDataType.STRING, id);
            meta.displayName(Text.parse(name).decoration(TextDecoration.ITALIC, false));
        });
        return item;
    }

    private void applyModel(ItemMeta meta, String raw) {
        if (raw == null || raw.isBlank()) {
            return;
        }
        NamespacedKey key = NamespacedKey.fromString(raw.contains(":") ? raw : "papiez:" + raw);
        if (key != null) {
            meta.setItemModel(key);
        }
    }

    private static Material material(String raw, Material fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        try {
            return Material.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            return fallback;
        }
    }
}

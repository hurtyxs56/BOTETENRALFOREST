package pl.eternalforest.lowca.duel;

import org.bukkit.Material;
import org.bukkit.enchantments.Enchantment;
import org.bukkit.entity.Player;
import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.PlayerInventory;
import pl.eternalforest.lowca.LowcaPlugin;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class KitService {
    public static final int STORAGE_SIZE = 36;
    public static final int SLOT_HELMET = 36;
    public static final int SLOT_CHEST = 37;
    public static final int SLOT_LEGS = 38;
    public static final int SLOT_BOOTS = 39;
    public static final int SLOT_OFFHAND = 40;
    public static final int EDITOR_CONTROL_START = 41;

    private final LowcaPlugin plugin;
    private final Map<UUID, DuelKit> preferred = new ConcurrentHashMap<>();

    public KitService(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    public void prefer(UUID playerId, DuelKit kit) {
        preferred.put(playerId, kit);
    }

    public DuelKit preferred(UUID playerId) {
        return preferred.getOrDefault(playerId, DuelKit.DIAMOND);
    }

    public void load() {
        for (DuelKit kit : DuelKit.values()) {
            String base = path(kit);
            if (!plugin.getConfig().contains(base + ".storage") && !plugin.getConfig().contains(base + ".helmet")) {
                KitContents defaults = defaultContents(kit);
                save(kit, new KitContents(
                        plugin.getConfig().getString(base + ".name", defaults.name()),
                        plugin.getConfig().contains(base + ".extra")
                                ? plugin.getConfig().getDouble(base + ".extra")
                                : defaults.extra(),
                        material(plugin.getConfig().getString(base + ".icon", defaults.icon().name())),
                        defaults.helmet(),
                        defaults.chestplate(),
                        defaults.leggings(),
                        defaults.boots(),
                        defaults.offhand(),
                        defaults.storage()
                ));
            }
        }
    }

    public KitContents get(DuelKit kit) {
        String base = path(kit);
        if (!plugin.getConfig().contains(base + ".storage") && !plugin.getConfig().contains(base + ".helmet")) {
            return defaultContents(kit);
        }
        ItemStack[] storage = new ItemStack[STORAGE_SIZE];
        for (int i = 0; i < STORAGE_SIZE; i++) {
            storage[i] = item(base + ".storage." + i);
        }
        return new KitContents(
                plugin.getConfig().getString(base + ".name", kit == DuelKit.NETHERITE ? "Netherite" : "Diament"),
                plugin.getConfig().getDouble(base + ".extra", kit == DuelKit.NETHERITE ? 20_000 : 0),
                material(plugin.getConfig().getString(base + ".icon", kit == DuelKit.NETHERITE ? "NETHERITE_SWORD" : "DIAMOND_SWORD")),
                item(base + ".helmet"),
                item(base + ".chestplate"),
                item(base + ".leggings"),
                item(base + ".boots"),
                item(base + ".offhand"),
                storage
        );
    }

    public void save(DuelKit kit, KitContents contents) {
        String base = path(kit);
        plugin.getConfig().set(base + ".name", contents.name());
        plugin.getConfig().set(base + ".extra", contents.extra());
        plugin.getConfig().set(base + ".icon", contents.icon().name());
        plugin.getConfig().set(base + ".helmet", contents.helmet());
        plugin.getConfig().set(base + ".chestplate", contents.chestplate());
        plugin.getConfig().set(base + ".leggings", contents.leggings());
        plugin.getConfig().set(base + ".boots", contents.boots());
        plugin.getConfig().set(base + ".offhand", contents.offhand());
        plugin.getConfig().set(base + ".storage", null);
        for (int i = 0; i < STORAGE_SIZE; i++) {
            ItemStack stack = contents.storage()[i];
            if (stack != null && !stack.getType().isAir()) {
                plugin.getConfig().set(base + ".storage." + i, stack);
            }
        }
        plugin.saveConfig();
    }

    public void saveFromEditor(DuelKit kit, Inventory inventory, double extra) {
        KitContents current = get(kit);
        ItemStack[] storage = new ItemStack[STORAGE_SIZE];
        for (int i = 0; i < STORAGE_SIZE; i++) {
            storage[i] = cloneLive(inventory.getItem(i));
        }
        save(kit, new KitContents(
                current.name(),
                extra,
                current.icon(),
                cloneLive(inventory.getItem(SLOT_HELMET)),
                cloneLive(inventory.getItem(SLOT_CHEST)),
                cloneLive(inventory.getItem(SLOT_LEGS)),
                cloneLive(inventory.getItem(SLOT_BOOTS)),
                cloneLive(inventory.getItem(SLOT_OFFHAND)),
                storage
        ));
    }

    public void fillEditor(Inventory inventory, DuelKit kit) {
        KitContents contents = get(kit);
        for (int i = 0; i < STORAGE_SIZE; i++) {
            inventory.setItem(i, cloneLive(contents.storage()[i]));
        }
        inventory.setItem(SLOT_HELMET, cloneLive(contents.helmet()));
        inventory.setItem(SLOT_CHEST, cloneLive(contents.chestplate()));
        inventory.setItem(SLOT_LEGS, cloneLive(contents.leggings()));
        inventory.setItem(SLOT_BOOTS, cloneLive(contents.boots()));
        inventory.setItem(SLOT_OFFHAND, cloneLive(contents.offhand()));
    }

    public void apply(Player player, DuelKit kit) {
        KitContents contents = get(kit);
        PlayerInventory inventory = player.getInventory();
        inventory.clear();
        inventory.setStorageContents(cloneAll(contents.storage()));
        inventory.setHelmet(cloneLive(contents.helmet()));
        inventory.setChestplate(cloneLive(contents.chestplate()));
        inventory.setLeggings(cloneLive(contents.leggings()));
        inventory.setBoots(cloneLive(contents.boots()));
        inventory.setItemInOffHand(cloneLive(contents.offhand()) == null ? new ItemStack(Material.AIR) : cloneLive(contents.offhand()));
        inventory.setHeldItemSlot(0);
        player.updateInventory();
    }

    public KitContents defaultContents(DuelKit kit) {
        boolean netherite = kit == DuelKit.NETHERITE;
        ItemStack[] storage = new ItemStack[STORAGE_SIZE];
        storage[0] = enchanted(netherite ? Material.NETHERITE_SWORD : Material.DIAMOND_SWORD, Enchantment.SHARPNESS, 5);
        storage[1] = new ItemStack(Material.GOLDEN_APPLE, 8);
        storage[2] = new ItemStack(Material.COOKED_BEEF, 32);
        return new KitContents(
                netherite ? "Netherite" : "Diament",
                netherite ? 20_000 : 0,
                netherite ? Material.NETHERITE_SWORD : Material.DIAMOND_SWORD,
                enchanted(netherite ? Material.NETHERITE_HELMET : Material.DIAMOND_HELMET, Enchantment.PROTECTION, 4),
                enchanted(netherite ? Material.NETHERITE_CHESTPLATE : Material.DIAMOND_CHESTPLATE, Enchantment.PROTECTION, 4),
                enchanted(netherite ? Material.NETHERITE_LEGGINGS : Material.DIAMOND_LEGGINGS, Enchantment.PROTECTION, 4),
                enchanted(netherite ? Material.NETHERITE_BOOTS : Material.DIAMOND_BOOTS, Enchantment.PROTECTION, 4),
                new ItemStack(Material.SHIELD),
                storage
        );
    }

    private ItemStack item(String path) {
        return cloneLive(plugin.getConfig().getItemStack(path));
    }

    private static ItemStack enchanted(Material material, Enchantment enchantment, int level) {
        ItemStack item = new ItemStack(material);
        item.addUnsafeEnchantment(enchantment, level);
        item.addUnsafeEnchantment(Enchantment.UNBREAKING, 3);
        return item;
    }

    private static ItemStack cloneLive(ItemStack item) {
        if (item == null || item.getType().isAir()) {
            return null;
        }
        return item.clone();
    }

    private static ItemStack[] cloneAll(ItemStack[] items) {
        ItemStack[] copy = new ItemStack[items.length];
        for (int i = 0; i < items.length; i++) {
            copy[i] = cloneLive(items[i]);
        }
        return copy;
    }

    private static Material material(String name) {
        Material material = name == null ? null : Material.matchMaterial(name);
        return material == null ? Material.CHEST : material;
    }

    private static String path(DuelKit kit) {
        return "duel.kits." + kit.name().toLowerCase();
    }

    public record KitContents(
            String name,
            double extra,
            Material icon,
            ItemStack helmet,
            ItemStack chestplate,
            ItemStack leggings,
            ItemStack boots,
            ItemStack offhand,
            ItemStack[] storage
    ) {
    }
}

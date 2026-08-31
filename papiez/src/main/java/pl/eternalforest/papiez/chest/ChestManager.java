package pl.eternalforest.papiez.chest;

import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.util.Locations;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;

public final class ChestManager {
    private final PapiezPlugin plugin;
    private final List<PlacedChest> placed = new ArrayList<>();
    private final Set<UUID> opening = ConcurrentHashMap.newKeySet();

    public ChestManager(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    public void load() {
        placed.clear();
        List<Map<?, ?>> raw = plugin.data().raw().getMapList("chests");
        for (Map<?, ?> map : raw) {
            try {
                UUID interaction = UUID.fromString(String.valueOf(map.get("interaction")));
                UUID body = UUID.fromString(String.valueOf(map.get("body")));
                UUID lid = UUID.fromString(String.valueOf(map.get("lid")));
                Location location = Locations.deserialize(String.valueOf(map.get("location")));
                if (location != null) {
                    placed.add(new PlacedChest(interaction, body, lid, location));
                }
            } catch (RuntimeException ignored) {
                // skip broken
            }
        }
    }

    public void save() {
        List<Map<String, String>> raw = new ArrayList<>();
        for (PlacedChest chest : placed) {
            raw.add(Map.of(
                    "interaction", chest.interactionId().toString(),
                    "body", chest.bodyId().toString(),
                    "lid", chest.lidId().toString(),
                    "location", Locations.serialize(chest.location())
            ));
        }
        plugin.data().raw().set("chests", raw);
        plugin.data().save();
    }

    public PlacedChest place(Location location) {
        Location snapped = location.clone();
        snapped.setX(Math.floor(snapped.getX()) + 0.5);
        snapped.setY(Math.floor(snapped.getY()));
        snapped.setZ(Math.floor(snapped.getZ()) + 0.5);
        PlacedChest chest = PlacedChest.spawn(plugin, snapped);
        placed.add(chest);
        save();
        return chest;
    }

    public PlacedChest byEntity(UUID uuid) {
        for (PlacedChest chest : placed) {
            if (chest.interactionId().equals(uuid) || chest.bodyId().equals(uuid) || chest.lidId().equals(uuid)) {
                return chest;
            }
        }
        return null;
    }

    public boolean isOpening(UUID playerId) {
        return opening.contains(playerId);
    }

    public void markOpening(UUID playerId, boolean value) {
        if (value) {
            opening.add(playerId);
        } else {
            opening.remove(playerId);
        }
    }

    public boolean takeKey(Player player) {
        if (!plugin.getConfig().getBoolean("chest.consume-key", true)) {
            return hasKey(player);
        }
        for (int slot = 0; slot < player.getInventory().getSize(); slot++) {
            ItemStack stack = player.getInventory().getItem(slot);
            if (plugin.items().isKey(stack)) {
                stack.setAmount(stack.getAmount() - 1);
                return true;
            }
        }
        return false;
    }

    public boolean hasKey(Player player) {
        for (ItemStack stack : player.getInventory().getContents()) {
            if (plugin.items().isKey(stack)) {
                return true;
            }
        }
        return false;
    }

    public boolean takeChestItem(Player player) {
        if (!plugin.getConfig().getBoolean("chest.consume-chest-item", true)) {
            return true;
        }
        ItemStack hand = player.getInventory().getItemInMainHand();
        if (plugin.items().isChest(hand)) {
            hand.setAmount(hand.getAmount() - 1);
            return true;
        }
        return false;
    }

    public Reward rollReward() {
        List<Reward> rewards = rewards();
        int total = rewards.stream().mapToInt(Reward::chance).sum();
        if (total <= 0 || rewards.isEmpty()) {
            return new Reward(Material.GOLD_INGOT, 1, 100, "&6Złoto Papieża", List.of());
        }
        int roll = ThreadLocalRandom.current().nextInt(total);
        int cursor = 0;
        for (Reward reward : rewards) {
            cursor += reward.chance();
            if (roll < cursor) {
                return reward;
            }
        }
        return rewards.getFirst();
    }

    public List<Reward> rewards() {
        List<Reward> out = new ArrayList<>();
        List<Map<?, ?>> list = plugin.getConfig().getMapList("chest.rewards");
        if (list.isEmpty()) {
            ConfigurationSection section = plugin.getConfig().getConfigurationSection("chest.rewards");
            if (section != null) {
                for (String key : section.getKeys(false)) {
                    ConfigurationSection entry = section.getConfigurationSection(key);
                    if (entry != null) {
                        out.add(Reward.from(entry));
                    }
                }
            }
        } else {
            for (Map<?, ?> map : list) {
                out.add(Reward.from(map));
            }
        }
        return out;
    }

    public void removeAll() {
        for (Iterator<PlacedChest> iterator = placed.iterator(); iterator.hasNext(); ) {
            iterator.next().remove();
            iterator.remove();
        }
        save();
    }

    public record Reward(Material material, int amount, int chance, String name, List<String> lore) {
        static Reward from(ConfigurationSection section) {
            return new Reward(
                    material(section.getString("material", "GOLD_INGOT")),
                    Math.max(1, section.getInt("amount", 1)),
                    Math.max(1, section.getInt("chance", 10)),
                    section.getString("name", ""),
                    section.getStringList("lore")
            );
        }

        static Reward from(Map<?, ?> map) {
            return new Reward(
                    material(String.valueOf(map.get("material") == null ? "GOLD_INGOT" : map.get("material"))),
                    Math.max(1, asInt(map.get("amount"), 1)),
                    Math.max(1, asInt(map.get("chance"), 10)),
                    map.get("name") == null ? "" : String.valueOf(map.get("name")),
                    lore(map.get("lore"))
            );
        }

        private static int asInt(Object value, int fallback) {
            if (value instanceof Number number) {
                return number.intValue();
            }
            try {
                return value == null ? fallback : Integer.parseInt(String.valueOf(value));
            } catch (NumberFormatException exception) {
                return fallback;
            }
        }

        @SuppressWarnings("unchecked")
        private static List<String> lore(Object value) {
            if (value instanceof List<?> list) {
                List<String> out = new ArrayList<>();
                for (Object entry : list) {
                    out.add(String.valueOf(entry));
                }
                return out;
            }
            return List.of();
        }

        private static Material material(String raw) {
            try {
                return Material.valueOf(raw.trim().toUpperCase(Locale.ROOT));
            } catch (RuntimeException exception) {
                return Material.GOLD_INGOT;
            }
        }
    }
}

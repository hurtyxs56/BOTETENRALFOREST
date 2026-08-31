package pl.eternalforest.lowca.integrations.znpcs;

import org.bukkit.configuration.file.FileConfiguration;
import org.bukkit.entity.Player;
import pl.eternalforest.lowca.LowcaPlugin;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class ZNPCsManager {
    private final LowcaPlugin plugin;
    private final Set<String> hunterIds = ConcurrentHashMap.newKeySet();
    private final Map<UUID, Long> pendingAssignment = new ConcurrentHashMap<>();

    public ZNPCsManager(LowcaPlugin plugin) {
        this.plugin = plugin;
        reload();
    }

    public void reload() {
        hunterIds.clear();
        FileConfiguration config = plugin.getConfig();
        Object singular = config.get("npc.hunter-npc-id");
        if (singular != null && !"null".equalsIgnoreCase(String.valueOf(singular))) {
            String id = normalize(String.valueOf(singular));
            if (id != null && !id.equals("-1") && !id.equals("0")) {
                hunterIds.add(id);
            }
        }
        List<?> listed = config.getList("npc.hunter-npcs", List.of());
        if (listed != null) {
            for (Object value : listed) {
                String id = normalize(String.valueOf(value));
                if (id != null) {
                    hunterIds.add(id);
                }
            }
        }
    }

    public boolean isHunter(String npcId) {
        String id = normalize(npcId);
        return id != null && hunterIds.contains(id);
    }

    public Set<String> hunterIds() {
        return Set.copyOf(hunterIds);
    }

    public void beginAssignment(Player player) {
        int timeout = Math.max(5, plugin.getConfig().getInt("npc.assign-timeout-seconds", 30));
        pendingAssignment.put(player.getUniqueId(), System.currentTimeMillis() + timeout * 1000L);
        plugin.messages().send(player, "npc-click-prompt");
        plugin.getServer().getScheduler().runTaskLater(plugin, () -> {
            Long until = pendingAssignment.get(player.getUniqueId());
            if (until != null && until <= System.currentTimeMillis()) {
                pendingAssignment.remove(player.getUniqueId());
                if (player.isOnline()) {
                    plugin.messages().send(player, "npc-timeout");
                }
            }
        }, timeout * 20L);
    }

    public boolean isAssigning(Player player) {
        Long until = pendingAssignment.get(player.getUniqueId());
        if (until == null) {
            return false;
        }
        if (until < System.currentTimeMillis()) {
            pendingAssignment.remove(player.getUniqueId());
            return false;
        }
        return true;
    }

    public boolean assign(Player player, String npcId) {
        String id = normalize(npcId);
        if (id == null) {
            return false;
        }
        pendingAssignment.remove(player.getUniqueId());
        if (hunterIds.contains(id)) {
            plugin.messages().send(player, "npc-already", Map.of("id", id));
            return true;
        }
        hunterIds.add(id);
        persist();
        plugin.messages().send(player, "npc-set", Map.of("id", id));
        return true;
    }

    public boolean remove(String npcId) {
        String id = normalize(npcId);
        if (id == null || !hunterIds.remove(id)) {
            return false;
        }
        persist();
        return true;
    }

    public void clear() {
        hunterIds.clear();
        persist();
    }

    public boolean leftEnabled() {
        return plugin.getConfig().getBoolean("npc.open-menu-on.left-click", true);
    }

    public boolean rightEnabled() {
        return plugin.getConfig().getBoolean("npc.open-menu-on.right-click", true);
    }

    private void persist() {
        List<String> ordered = new ArrayList<>(new LinkedHashSet<>(hunterIds));
        plugin.getConfig().set("npc.hunter-npcs", ordered.stream().map(this::asConfigValue).toList());
        plugin.getConfig().set("npc.hunter-npc-id", ordered.isEmpty() ? -1 : asConfigValue(ordered.getFirst()));
        plugin.getConfig().set("npc.plugin", "ZNPCs");
        plugin.saveConfig();
    }

    private Object asConfigValue(String id) {
        try {
            return Integer.parseInt(id);
        } catch (NumberFormatException exception) {
            return id;
        }
    }

    private String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        String id = raw.trim();
        if (id.isEmpty() || "null".equalsIgnoreCase(id)) {
            return null;
        }
        if (id.endsWith(".0")) {
            id = id.substring(0, id.length() - 2);
        }
        return id;
    }
}

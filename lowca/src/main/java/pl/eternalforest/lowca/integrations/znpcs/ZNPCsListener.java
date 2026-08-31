package pl.eternalforest.lowca.integrations.znpcs;

import org.bukkit.entity.Player;
import org.bukkit.event.Cancellable;
import org.bukkit.event.Event;
import org.bukkit.event.EventPriority;
import org.bukkit.event.HandlerList;
import org.bukkit.event.Listener;
import org.bukkit.plugin.EventExecutor;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.utils.Perms;
import pl.eternalforest.lowca.utils.Sounds;

import java.lang.reflect.Method;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

public final class ZNPCsListener implements Listener, EventExecutor {
    private static final List<String> EVENT_CLASSES = List.of(
            "lol.pyr.znpcsplus.api.event.NpcInteractEvent",
            "lol.pyr.znpcsplus.interaction.NpcInteractEvent",
            "io.github.znetworkw.znpcserver.npc.event.NPCInteractEvent",
            "io.github.znetworkw.znpcserver.listeners.NPCInteractEvent",
            "io.github.gonalez.znpcs.npc.event.NPCInteractEvent",
            "io.github.gonalez.znpcserver.npc.event.NPCInteractEvent"
    );

    private final LowcaPlugin plugin;
    private final ZNPCsManager manager;
    private boolean registered;

    public ZNPCsListener(LowcaPlugin plugin, ZNPCsManager manager) {
        this.plugin = plugin;
        this.manager = manager;
    }

    public boolean register() {
        boolean any = false;
        for (String className : EVENT_CLASSES) {
            try {
                Class<?> raw = Class.forName(className);
                if (!Event.class.isAssignableFrom(raw)) {
                    continue;
                }
                @SuppressWarnings("unchecked")
                Class<? extends Event> eventClass = (Class<? extends Event>) raw;
                plugin.getServer().getPluginManager().registerEvent(
                        eventClass, this, EventPriority.HIGH, this, plugin, false
                );
                any = true;
                plugin.getLogger().info("Nasluchiwanie klikniec ZNPCs: " + className);
            } catch (ClassNotFoundException ignored) {
                // inna dystrybucja ZNPCs
            }
        }
        registered = any;
        return any;
    }

    public void unregister() {
        if (registered) {
            HandlerList.unregisterAll(this);
            registered = false;
        }
    }

    @Override
    public void execute(Listener listener, Event event) {
        Player player = extractPlayer(event);
        String npcId = extractNpcId(event);
        if (player == null || npcId == null) {
            return;
        }
        Click click = extractClick(event);
        if (manager.isAssigning(player)) {
            if (!Perms.canSetNpc(player)) {
                return;
            }
            manager.assign(player, npcId);
            cancel(event);
            return;
        }
        if (!manager.isHunter(npcId)) {
            return;
        }
        boolean allowed = (click == Click.LEFT && manager.leftEnabled())
                || (click == Click.RIGHT && manager.rightEnabled())
                || click == Click.UNKNOWN;
        if (!allowed) {
            return;
        }
        if (!Perms.canUseMenu(player)) {
            plugin.messages().send(player, "menu-no-permission");
            cancel(event);
            return;
        }
        cancel(event);
        plugin.getServer().getScheduler().runTask(plugin, () -> {
            plugin.guis().openHunter(player);
            Sounds.play(plugin, player, "menu-open");
        });
    }

    private Player extractPlayer(Event event) {
        Object value = invoke(event, "getPlayer", "getClicker", "getWhoClicked", "getInteractor");
        return value instanceof Player player ? player : null;
    }

    private String extractNpcId(Event event) {
        Object id = firstId(event);
        if (id != null) {
            return stringify(id);
        }
        Object npc = invoke(event, "getNpc", "getNPC", "getEntry", "getNpcEntry", "getHologram");
        if (npc == null) {
            return null;
        }
        id = firstId(npc);
        if (id != null) {
            return stringify(id);
        }
        Object nested = invoke(npc, "getNpcPojo", "getNpcData", "getData", "getPackets", "getNpc");
        if (nested != null) {
            id = firstId(nested);
            if (id != null) {
                return stringify(id);
            }
        }
        return null;
    }

    private Object firstId(Object target) {
        return invoke(target, "getId", "getNpcId", "getEntityId", "getUUID", "getUuid", "getUniqueId");
    }

    private Click extractClick(Event event) {
        Object type = invoke(event, "getClickType", "getType", "getAction", "getInteractionType", "getHand");
        if (type == null) {
            return Click.UNKNOWN;
        }
        String raw = type.toString().toUpperCase(Locale.ROOT);
        if (raw.contains("LEFT") || raw.contains("ATTACK")) {
            return Click.LEFT;
        }
        if (raw.contains("RIGHT") || raw.contains("INTERACT")) {
            return Click.RIGHT;
        }
        return Click.UNKNOWN;
    }

    private void cancel(Event event) {
        if (event instanceof Cancellable cancellable) {
            cancellable.setCancelled(true);
            return;
        }
        try {
            Method method = event.getClass().getMethod("setCancelled", boolean.class);
            method.invoke(event, true);
        } catch (ReflectiveOperationException ignored) {
            // zdarzenie nie jest anulowalne
        }
    }

    private Object invoke(Object target, String... methods) {
        if (target == null) {
            return null;
        }
        Class<?> type = target.getClass();
        for (String name : methods) {
            try {
                Method method = type.getMethod(name);
                method.setAccessible(true);
                Object value = method.invoke(target);
                if (value != null) {
                    return value;
                }
            } catch (ReflectiveOperationException ignored) {
                // kolejna metoda
            }
        }
        return null;
    }

    private String stringify(Object id) {
        if (id instanceof UUID uuid) {
            return uuid.toString();
        }
        if (id instanceof Number number) {
            return String.valueOf(number.longValue());
        }
        String text = String.valueOf(id).trim();
        return text.isEmpty() ? null : text;
    }

    private enum Click { LEFT, RIGHT, UNKNOWN }
}

package pl.eternalforest.papiez.gui;

import io.papermc.paper.event.player.AsyncChatEvent;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import pl.eternalforest.papiez.PapiezPlugin;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class ChatPrompt implements Listener {
    public enum Type {
        MESSAGE_THROW_ONE,
        MESSAGE_THROW_DONE,
        MESSAGE_ACTIONBAR,
        SOUND_DISAPPEAR
    }

    private final PapiezPlugin plugin;
    private final Map<UUID, Type> pending = new ConcurrentHashMap<>();

    public ChatPrompt(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    public void request(Player player, Type type) {
        pending.put(player.getUniqueId(), type);
        player.closeInventory();
        plugin.messages().send(player, type == Type.SOUND_DISAPPEAR ? "prompt-sound" : "prompt-message");
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (pending.remove(player.getUniqueId()) != null && player.isOnline()) {
                plugin.messages().send(player, "prompt-cancel");
            }
        }, 20L * 30);
    }

    @EventHandler
    public void onChat(AsyncChatEvent event) {
        Type type = pending.remove(event.getPlayer().getUniqueId());
        if (type == null) {
            return;
        }
        event.setCancelled(true);
        String text = PlainTextComponentSerializer.plainText().serialize(event.message());
        Bukkit.getScheduler().runTask(plugin, () -> apply(event.getPlayer(), type, text));
    }

    private void apply(Player player, Type type, String text) {
        if (text.equalsIgnoreCase("wyjdź") || text.equalsIgnoreCase("wyjdz") || text.equalsIgnoreCase("cancel")) {
            plugin.messages().send(player, "prompt-cancel");
            return;
        }
        switch (type) {
            case MESSAGE_THROW_ONE -> plugin.getConfig().set("messages.throw-one", text);
            case MESSAGE_THROW_DONE -> plugin.getConfig().set("messages.throw-done", text);
            case MESSAGE_ACTIONBAR -> plugin.getConfig().set("messages.actionbar", text);
            case SOUND_DISAPPEAR -> plugin.getConfig().set("sounds.disappear.sound", text);
        }
        plugin.saveConfig();
        plugin.messages().send(player, "prompt-saved", Map.of("value", text));
    }
}

package pl.eternalforest.papiez;

import net.kyori.adventure.audience.Audience;
import net.kyori.adventure.text.Component;
import org.bukkit.command.CommandSender;
import pl.eternalforest.papiez.util.Text;

import java.util.Map;

public final class Messages {
    private final PapiezPlugin plugin;

    public Messages(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    public String raw(String key) {
        return plugin.getConfig().getString("messages." + key, key);
    }

    public String prefix() {
        return plugin.getConfig().getString("messages.prefix", "");
    }

    public Component component(String key, Map<String, String> replacements) {
        String raw = raw(key);
        if (!key.equals("prefix") && !raw.startsWith(prefix())) {
            raw = prefix() + raw;
        }
        return Text.parse(raw, replacements);
    }

    public void send(Audience audience, String key) {
        send(audience, key, Map.of());
    }

    public void send(Audience audience, String key, Map<String, String> replacements) {
        String raw = Text.apply(raw(key), replacements);
        String prefix = prefix();
        for (String line : raw.split("\n", -1)) {
            String out = line;
            if (!key.equals("prefix") && !out.startsWith(prefix)) {
                out = prefix + out;
            }
            audience.sendMessage(Text.parse(out));
        }
    }

    public void sendRaw(CommandSender sender, String text) {
        sender.sendMessage(Text.parse(text));
    }

    public void broadcast(String key, Map<String, String> replacements) {
        plugin.getServer().getOnlinePlayers().forEach(player -> send(player, key, replacements));
        send(plugin.getServer().getConsoleSender(), key, replacements);
    }
}

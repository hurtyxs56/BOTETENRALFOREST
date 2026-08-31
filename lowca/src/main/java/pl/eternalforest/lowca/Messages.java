package pl.eternalforest.lowca;

import net.kyori.adventure.audience.Audience;
import net.kyori.adventure.text.Component;
import org.bukkit.command.CommandSender;
import pl.eternalforest.lowca.utils.Text;

import java.util.Map;

public final class Messages {
    private final LowcaPlugin plugin;

    public Messages(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    public String raw(String key) {
        return plugin.getConfig().getString("messages." + key, key);
    }

    public String prefix() {
        return plugin.getConfig().getString("messages.prefix", "");
    }

    public Component component(String key) {
        return component(key, Map.of());
    }

    public Component component(String key, Map<String, String> replacements) {
        String raw = raw(key);
        if (!key.equals("prefix") && !raw.startsWith(prefix())) {
            raw = prefix() + raw;
        }
        return Text.parse(raw, replacements);
    }

    public Component componentNoPrefix(String key, Map<String, String> replacements) {
        return Text.parse(raw(key), replacements);
    }

    public void send(Audience audience, String key) {
        send(audience, key, Map.of());
    }

    public void send(Audience audience, String key, Map<String, String> replacements) {
        String raw = Text.apply(raw(key), replacements);
        String prefix = prefix();
        String[] lines = raw.split("\n", -1);
        for (int i = 0; i < lines.length; i++) {
            String line = lines[i];
            if (i == 0 && !key.equals("prefix") && !line.startsWith(prefix)) {
                line = prefix + line;
            }
            audience.sendMessage(Text.parse(line));
        }
    }

    public void sendRaw(CommandSender sender, String text) {
        sender.sendMessage(Text.parse(text));
    }
}

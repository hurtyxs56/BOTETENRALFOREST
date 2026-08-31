package pl.eternalforest.papiez.util;

import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.format.TextDecoration;
import net.kyori.adventure.text.minimessage.MiniMessage;
import net.kyori.adventure.text.serializer.legacy.LegacyComponentSerializer;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public final class Text {
    private static final LegacyComponentSerializer LEGACY = LegacyComponentSerializer.legacyAmpersand();
    private static final MiniMessage MINI = MiniMessage.miniMessage();
    private static final PlainTextComponentSerializer PLAIN = PlainTextComponentSerializer.plainText();

    private Text() {
    }

    public static String apply(String raw, Map<String, String> replacements) {
        if (raw == null) {
            return "";
        }
        String out = raw.replace("\\n", "\n");
        if (replacements != null) {
            for (Map.Entry<String, String> entry : replacements.entrySet()) {
                String value = entry.getValue() == null ? "" : entry.getValue();
                out = out.replace("%" + entry.getKey() + "%", value);
                out = out.replace("{" + entry.getKey() + "}", value);
            }
        }
        return out;
    }

    public static Component parse(String raw) {
        return parse(raw, Map.of());
    }

    public static Component parse(String raw, Map<String, String> replacements) {
        String text = apply(raw, replacements);
        if (text.isEmpty()) {
            return Component.empty();
        }
        if (text.indexOf('<') >= 0 && text.indexOf('>') > text.indexOf('<')) {
            try {
                return MINI.deserialize(text);
            } catch (RuntimeException ignored) {
                // legacy
            }
        }
        return LEGACY.deserialize(text);
    }

    public static Component itemName(String raw) {
        return parse(raw).decoration(TextDecoration.ITALIC, false);
    }

    public static List<Component> parseLines(List<String> lines, Map<String, String> replacements) {
        List<Component> out = new ArrayList<>();
        if (lines == null) {
            return out;
        }
        for (String line : lines) {
            out.add(parse(line, replacements).decoration(TextDecoration.ITALIC, false));
        }
        return out;
    }

    public static String plain(Component component) {
        return PLAIN.serialize(component);
    }
}

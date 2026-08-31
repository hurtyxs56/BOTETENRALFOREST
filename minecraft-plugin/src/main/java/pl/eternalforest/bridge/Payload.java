package pl.eternalforest.bridge;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;

import java.util.Locale;
import java.util.UUID;

public final class Payload {

    private Payload() {
    }

    public static String str(JsonObject object, String key) {
        return str(object, key, "");
    }

    public static String str(JsonObject object, String first, String... rest) {
        if (object == null) {
            return "";
        }
        String value = readString(object, first);
        if (!value.isEmpty()) {
            return value;
        }
        for (String key : rest) {
            value = readString(object, key);
            if (!value.isEmpty()) {
                return value;
            }
        }
        return "";
    }

    public static String str(JsonObject object, String key, String fallback) {
        String value = readString(object, key);
        return value.isEmpty() ? fallback : value;
    }

    public static Long boxedLong(JsonObject object, String... keys) {
        if (object == null) {
            return null;
        }
        for (String key : keys) {
            if (!object.has(key) || object.get(key).isJsonNull()) {
                continue;
            }
            try {
                return object.get(key).getAsLong();
            } catch (RuntimeException ignored) {
                try {
                    return Long.parseLong(object.get(key).getAsString().trim());
                } catch (RuntimeException ignoredToo) {
                    // nastepny klucz
                }
            }
        }
        return null;
    }

    public static double number(JsonObject object, String key, double fallback) {
        if (object == null || !object.has(key) || object.get(key).isJsonNull()) {
            return fallback;
        }
        try {
            return object.get(key).getAsDouble();
        } catch (RuntimeException exception) {
            try {
                return Double.parseDouble(object.get(key).getAsString().trim());
            } catch (RuntimeException ignored) {
                return fallback;
            }
        }
    }

    public static boolean bool(JsonObject object, String key, boolean fallback) {
        if (object == null || !object.has(key) || object.get(key).isJsonNull()) {
            return fallback;
        }
        try {
            return object.get(key).getAsBoolean();
        } catch (RuntimeException exception) {
            return fallback;
        }
    }

    public static UUID uuid(JsonObject object) {
        String raw = str(object, "uuid", "uniqueId", "playerUuid");
        if (raw.isEmpty()) {
            return null;
        }
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    private static String readString(JsonObject object, String key) {
        if (object == null || !object.has(key) || object.get(key).isJsonNull()) {
            return "";
        }
        JsonElement element = object.get(key);
        try {
            return element.getAsString().trim();
        } catch (RuntimeException exception) {
            return element.toString();
        }
    }

    public static String firstNonBlank(String... values) {
        if (values == null) {
            return "";
        }
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value.trim();
            }
        }
        return "";
    }

    public static boolean looksLikeSecret(String line) {
        if (line == null || line.isEmpty()) {
            return false;
        }
        String lower = line.toLowerCase(Locale.ROOT);
        return lower.contains("token")
                || lower.contains("password")
                || lower.contains("secret")
                || lower.contains("api_key");
    }

    public static String redact(String line) {
        if (line == null || line.isEmpty() || !looksLikeSecret(line)) {
            return line;
        }
        return line.replaceAll("(?i)(token|password|secret|api_key)\\s*[:=]\\s*\\S+", "$1=[REDACTED]");
    }
}

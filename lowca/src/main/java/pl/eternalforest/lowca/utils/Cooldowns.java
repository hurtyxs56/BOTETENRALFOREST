package pl.eternalforest.lowca.utils;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class Cooldowns {
    private final Map<String, Long> until = new ConcurrentHashMap<>();

    public boolean ready(UUID player, String key, int seconds) {
        if (seconds <= 0) {
            return true;
        }
        String id = player + ":" + key;
        long now = System.currentTimeMillis();
        Long readyAt = until.get(id);
        if (readyAt != null && readyAt > now) {
            return false;
        }
        until.put(id, now + seconds * 1000L);
        return true;
    }

    public int remainingSeconds(UUID player, String key) {
        String id = player + ":" + key;
        Long readyAt = until.get(id);
        if (readyAt == null) {
            return 0;
        }
        long left = readyAt - System.currentTimeMillis();
        return left <= 0 ? 0 : (int) Math.ceil(left / 1000.0);
    }

    public void clear(UUID player) {
        String prefix = player + ":";
        until.keySet().removeIf(key -> key.startsWith(prefix));
    }
}

package pl.eternalforest.papiez.event;

import org.bukkit.scheduler.BukkitTask;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.util.WarsawTime;

public final class EventScheduler {
    private final PapiezPlugin plugin;
    private BukkitTask task;
    private String lastSlot = "";

    public EventScheduler(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    public void start() {
        stop();
        task = plugin.getServer().getScheduler().runTaskTimer(plugin, this::tick, 20L, 20L);
    }

    public void stop() {
        if (task != null) {
            task.cancel();
            task = null;
        }
    }

    private void tick() {
        if (!plugin.getConfig().getBoolean("event.enabled", true)) {
            return;
        }
        if (!WarsawTime.isEventMinute(plugin)) {
            return;
        }
        String slot = WarsawTime.todayIso(plugin) + "@" + WarsawTime.eventTime(plugin.getConfig());
        if (slot.equals(lastSlot)) {
            return;
        }
        lastSlot = slot;
        plugin.data().ensureToday();
        if (plugin.events().running() || plugin.data().completed()) {
            return;
        }
        plugin.getLogger().info("Uruchamianie eventu Papieża (" + slot + ", Europe/Warsaw).");
        plugin.events().start(true);
    }
}

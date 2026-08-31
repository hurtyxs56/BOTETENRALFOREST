package pl.eternalforest.papiez.event;

import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.entity.Entity;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;
import org.bukkit.scheduler.BukkitTask;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.npc.BoatRide;
import pl.eternalforest.papiez.npc.PopeNpc;
import pl.eternalforest.papiez.util.Effects;
import pl.eternalforest.papiez.util.WarsawTime;
import pl.eternalforest.papiez.util.WeightedRoll;

import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

public final class EventManager {
    private final PapiezPlugin plugin;
    private final PopeNpc pope;
    private final BoatRide boat;
    private final AtomicBoolean running = new AtomicBoolean(false);
    private EventPhase phase = EventPhase.IDLE;
    private BukkitTask autoThrowTask;
    private boolean usedBoat;

    public EventManager(PapiezPlugin plugin) {
        this.plugin = plugin;
        this.pope = new PopeNpc(plugin);
        this.boat = new BoatRide(plugin);
    }

    public PopeNpc pope() {
        return pope;
    }

    public boolean running() {
        return running.get();
    }

    public EventPhase phase() {
        return phase;
    }

    public void cleanupLeftovers() {
        for (UUID id : plugin.data().entities()) {
            Entity entity = Bukkit.getEntity(id);
            if (entity != null) {
                entity.remove();
            }
        }
        UUID boatId = plugin.data().boatId();
        if (boatId != null) {
            Entity entity = Bukkit.getEntity(boatId);
            if (entity != null) {
                entity.remove();
            }
        }
        plugin.data().entities(java.util.List.of());
        plugin.data().boatId(null);
        if (plugin.data().running() && plugin.getConfig().getBoolean("event.resume-after-restart", true)
                && !plugin.data().completed()
                && WarsawTime.todayIso(plugin).equals(plugin.data().dailyDate())
                && plugin.data().thrown() < plugin.data().planned()) {
            Bukkit.getScheduler().runTaskLater(plugin, () -> start(false, true), 40L);
        } else if (plugin.data().running()) {
            plugin.data().running(false);
            plugin.data().phase("IDLE");
        }
    }

    public boolean start(boolean scheduled) {
        return start(scheduled, false);
    }

    public boolean start(boolean scheduled, boolean resume) {
        if (scheduled && !plugin.getConfig().getBoolean("event.enabled", true)) {
            return false;
        }
        if (!running.compareAndSet(false, true)) {
            return false;
        }
        plugin.data().ensureToday();
        if (scheduled && plugin.data().completed()) {
            running.set(false);
            return false;
        }
        Location spawn = plugin.data().spawn();
        if (spawn == null) {
            running.set(false);
            plugin.getLogger().warning("Brak spawnu Papieża — /papiez setspawn");
            return false;
        }
        if (!resume || plugin.data().planned() <= 0) {
            int rolled = WeightedRoll.keys(plugin.getConfig().getConfigurationSection("keys.chances"));
            plugin.data().planned(rolled);
            plugin.data().thrown(0);
            plugin.data().completed(false);
        }
        usedBoat = false;
        plugin.data().running(true);
        setPhase(EventPhase.SPAWNING);
        String appearance = plugin.getConfig().getString("event.appearance", "BOAT").toUpperCase(Locale.ROOT);
        Location boatStart = plugin.data().boatStart();
        Location boatEnd = plugin.data().boatEnd();
        boolean boatOk = "BOAT".equals(appearance) && boatStart != null && boatEnd != null && !resume;
        if (boatOk) {
            usedBoat = true;
            setPhase(EventPhase.ARRIVING);
            boat.start(boatStart, boatEnd, pope, arrived -> beginThrowing());
        } else {
            Location at = resume && plugin.data().keyDrop() != null ? plugin.data().keyDrop() : spawn;
            pope.spawn(at);
            beginThrowing();
        }
        plugin.messages().broadcast("started", Map.of());
        return true;
    }

    public void stop(boolean natural) {
        cancelAutoThrow();
        if (!natural) {
            pope.remove();
            boat.remove();
        }
        setPhase(EventPhase.IDLE);
        running.set(false);
        plugin.data().running(false);
        plugin.data().phase("IDLE");
    }

    public void testDisappear() {
        Location loc = pope.valid() ? pope.location() : plugin.data().spawn();
        if (loc == null) {
            return;
        }
        if (!pope.valid()) {
            pope.spawn(loc);
        }
        finishEvent();
    }

    public void testKeyThrow() {
        Location origin = plugin.keys().throwOrigin();
        if (origin != null && !pope.valid()) {
            pope.spawn(origin);
        }
        if (pope.valid()) {
            pope.playThrowAnimation(() -> plugin.keys().throwFromPope());
        } else {
            plugin.keys().throwFromPope();
        }
    }

    public void onKeyThrown(int amount) {
        if (amount <= 0 || !running.get() || phase != EventPhase.THROWING) {
            return;
        }
        int planned = Math.max(1, plugin.data().planned());
        int thrown = Math.min(planned, plugin.data().thrown() + amount);
        plugin.data().thrown(thrown);
        if (pope.valid()) {
            pope.updateCounter(thrown, planned);
        }
        if (thrown >= planned && running.get() && phase == EventPhase.THROWING) {
            finishEvent();
        }
    }

    public boolean isPopePlayer(Player player) {
        if (player.hasPermission("papiez.pope") || player.hasPermission("papiez.admin")) {
            return true;
        }
        String configured = plugin.getConfig().getString("pope.player", "");
        if (configured == null || configured.isBlank()) {
            return false;
        }
        return configured.equalsIgnoreCase(player.getName()) || configured.equalsIgnoreCase(player.getUniqueId().toString());
    }

    public Player popePlayer() {
        String configured = plugin.getConfig().getString("pope.player", "");
        if (configured != null && !configured.isBlank()) {
            Player exact = Bukkit.getPlayerExact(configured);
            if (exact != null) {
                return exact;
            }
            try {
                Player byId = Bukkit.getPlayer(UUID.fromString(configured));
                if (byId != null) {
                    return byId;
                }
            } catch (IllegalArgumentException ignored) {
                // nick
            }
        }
        for (Player player : Bukkit.getOnlinePlayers()) {
            if (player.hasPermission("papiez.pope") && !player.hasPermission("papiez.admin")) {
                return player;
            }
        }
        return null;
    }

    private void beginThrowing() {
        if (!running.get()) {
            return;
        }
        setPhase(EventPhase.THROWING);
        Effects.playSound(plugin, pope.valid() ? pope.location() : plugin.data().spawn(), "sounds.arrive");
        int planned = plugin.data().planned();
        int thrown = plugin.data().thrown();
        pope.updateCounter(thrown, planned);
        Player popePlayer = popePlayer();
        String mode = plugin.getConfig().getString("keys.throw-mode", "both").toLowerCase(Locale.ROOT);
        boolean playerThrow = "player".equals(mode) || "both".equals(mode);
        boolean npcThrow = "npc".equals(mode) || "both".equals(mode) || popePlayer == null;
        if (playerThrow && popePlayer != null && plugin.getConfig().getBoolean("pope.give-keys-to-player", true)) {
            int remaining = Math.max(0, planned - thrown);
            if (remaining > 0) {
                ItemStack keys = plugin.items().key(remaining);
                Map<Integer, ItemStack> leftover = popePlayer.getInventory().addItem(keys);
                leftover.values().forEach(stack -> popePlayer.getWorld().dropItemNaturally(popePlayer.getLocation(), stack));
                popePlayer.getInventory().setItemInMainHand(plugin.items().key(1));
                plugin.messages().send(popePlayer, "given-key", Map.of());
            }
        }
        if (npcThrow && plugin.getConfig().getBoolean("keys.throwing-enabled", true)) {
            long startDelay = plugin.getConfig().getLong("keys.auto-throw-start-delay-ticks", 60L);
            long delay = Math.max(20L, plugin.getConfig().getLong("keys.auto-throw-delay-ticks", 45L));
            autoThrowTask = Bukkit.getScheduler().runTaskTimer(plugin, this::autoThrowTick, startDelay, delay);
        }
    }

    private void autoThrowTick() {
        if (!running.get() || phase != EventPhase.THROWING) {
            cancelAutoThrow();
            return;
        }
        if (!plugin.getConfig().getBoolean("keys.throwing-enabled", true)) {
            return;
        }
        if (plugin.data().thrown() >= plugin.data().planned()) {
            cancelAutoThrow();
            return;
        }
        if (pope.valid()) {
            pope.playThrowAnimation(() -> plugin.keys().throwFromPope());
        } else {
            plugin.keys().throwFromPope();
        }
    }

    private void finishEvent() {
        cancelAutoThrow();
        setPhase(EventPhase.FINISHING);
        int amount = Math.max(plugin.data().thrown(), plugin.data().planned());
        Map<String, String> vars = Map.of(
                "amount", String.valueOf(amount),
                "keys_word", WeightedRoll.keyWord(amount),
                "thrown", String.valueOf(plugin.data().thrown()),
                "planned", String.valueOf(plugin.data().planned())
        );
        plugin.messages().broadcast("throw-done", vars);
        Location loc = pope.valid() ? pope.location() : plugin.data().spawn();
        if (loc != null) {
            Effects.playSound(plugin, loc, "sounds.disappear");
            Effects.spawn(plugin, loc, "particles.disappear");
            Effects.spawn(plugin, loc.clone().add(0, 1.2, 0), "particles.disappear-burst");
        }
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            pope.remove();
            if (usedBoat) {
                boat.remove();
            }
            plugin.data().completed(true);
            plugin.data().running(false);
            plugin.data().phase("IDLE");
            setPhase(EventPhase.IDLE);
            running.set(false);
        }, 45L);
    }

    private void setPhase(EventPhase next) {
        this.phase = next;
        plugin.data().phase(next.name());
    }

    private void cancelAutoThrow() {
        if (autoThrowTask != null) {
            autoThrowTask.cancel();
            autoThrowTask = null;
        }
    }
}

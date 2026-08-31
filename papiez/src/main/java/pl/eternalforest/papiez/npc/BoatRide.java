package pl.eternalforest.papiez.npc;

import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.entity.Boat;
import org.bukkit.entity.Entity;
import org.bukkit.entity.EntityType;
import org.bukkit.persistence.PersistentDataType;
import org.bukkit.scheduler.BukkitTask;
import org.bukkit.util.Vector;
import pl.eternalforest.papiez.PapiezPlugin;

import java.util.ArrayList;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Consumer;

public final class BoatRide {
    private final PapiezPlugin plugin;
    private Boat boat;
    private BukkitTask task;

    public BoatRide(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    public void start(Location start, Location end, PopeNpc pope, Consumer<Location> onArrive) {
        remove();
        boat = (Boat) start.getWorld().spawnEntity(start, boatType());
        boat.setInvulnerable(true);
        boat.setPersistent(true);
        boat.getPersistentDataContainer().set(plugin.entityTypeKey(), PersistentDataType.STRING, "pope-boat");
        plugin.data().boatId(boat.getUniqueId());
        pope.spawn(start.clone().add(0, 0.2, 0));
        pope.mount(boat);
        double speed = plugin.getConfig().getDouble("boat.speed", 0.28);
        double arrive = plugin.getConfig().getDouble("boat.arrive-distance", 1.35);
        task = Bukkit.getScheduler().runTaskTimer(plugin, () -> {
            if (boat == null || !boat.isValid()) {
                stopTask();
                return;
            }
            Location here = boat.getLocation();
            Vector delta = end.toVector().subtract(here.toVector());
            delta.setY(0);
            if (delta.lengthSquared() <= arrive * arrive) {
                stopTask();
                pope.dismount();
                pope.lookTowards(end.clone().add(end.getDirection()));
                if (onArrive != null) {
                    onArrive.accept(end.clone());
                }
                return;
            }
            Vector dir = delta.normalize();
            float yaw = (float) Math.toDegrees(Math.atan2(-dir.getX(), dir.getZ()));
            boat.setRotation(yaw, 0f);
            pope.lookTowards(end);
            Vector velocity = dir.multiply(speed);
            velocity.setY(boat.getVelocity().getY());
            boat.setVelocity(velocity);
        }, 1L, 1L);
    }

    public void remove() {
        stopTask();
        if (boat != null && boat.isValid()) {
            for (Entity passenger : new ArrayList<>(boat.getPassengers())) {
                boat.removePassenger(passenger);
            }
            boat.remove();
        }
        boat = null;
        plugin.data().boatId(null);
    }

    public UUID id() {
        return boat == null ? null : boat.getUniqueId();
    }

    public boolean active() {
        return boat != null && boat.isValid();
    }

    private void stopTask() {
        if (task != null) {
            task.cancel();
            task = null;
        }
    }

    private EntityType boatType() {
        String raw = plugin.getConfig().getString("boat.entity", "OAK_BOAT");
        try {
            return EntityType.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            return EntityType.OAK_BOAT;
        }
    }
}

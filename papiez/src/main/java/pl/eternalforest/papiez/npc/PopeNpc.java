package pl.eternalforest.papiez.npc;

import org.bukkit.Bukkit;
import org.bukkit.Color;
import org.bukkit.Location;
import org.bukkit.entity.ArmorStand;
import org.bukkit.entity.Display;
import org.bukkit.entity.Entity;
import org.bukkit.entity.ItemDisplay;
import org.bukkit.entity.TextDisplay;
import org.bukkit.inventory.ItemStack;
import org.bukkit.persistence.PersistentDataType;
import org.bukkit.scheduler.BukkitTask;
import org.bukkit.util.Transformation;
import org.joml.Quaternionf;
import org.joml.Vector3f;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.util.Text;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class PopeNpc {
    private final PapiezPlugin plugin;
    private ArmorStand anchor;
    private ItemDisplay body;
    private ItemDisplay hand;
    private TextDisplay nameTag;
    private TextDisplay counterTag;
    private BukkitTask followTask;
    private boolean throwing;

    public PopeNpc(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    public void spawn(Location location) {
        remove();
        Location loc = location.clone();
        loc.setPitch(0f);
        anchor = loc.getWorld().spawn(loc, ArmorStand.class, stand -> {
            stand.setInvisible(true);
            stand.setMarker(false);
            stand.setSmall(true);
            stand.setBasePlate(false);
            stand.setGravity(false);
            stand.setCollidable(false);
            stand.setPersistent(true);
            stand.setInvulnerable(true);
            stand.customName(Text.parse(plugin.getConfig().getString("event.hologram-name", "&6&l✝ PAPIEŻ ✝")));
            stand.setCustomNameVisible(false);
            tag(stand, "pope-anchor");
        });
        body = spawnDisplay(loc.clone().add(0, 1.0, 0), plugin.items().displayModel("items.pope-model", org.bukkit.Material.PAPER), "pope-body");
        body.setTransformation(new Transformation(
                new Vector3f(0f, 0.15f, 0f),
                new Quaternionf(),
                new Vector3f(1.15f, 1.15f, 1.15f),
                new Quaternionf()
        ));
        hand = spawnDisplay(loc.clone().add(0, 1.35, 0.28), plugin.items().key(1), "pope-hand");
        hand.setTransformation(handPose(0f));
        nameTag = spawnText(loc.clone().add(0, 2.55, 0),
                plugin.getConfig().getString("event.hologram-name", "&6&l✝ PAPIEŻ ✝"), "pope-name");
        counterTag = spawnText(loc.clone().add(0, 2.28, 0), "&eKlucze dzisiaj: &f0&7/&f0", "pope-counter");
        followTask = Bukkit.getScheduler().runTaskTimer(plugin, this::syncDisplays, 1L, 1L);
        plugin.data().entities(ids());
    }

    public void mount(Entity vehicle) {
        if (anchor != null && vehicle != null && anchor.isValid()) {
            vehicle.addPassenger(anchor);
        }
    }

    public void dismount() {
        if (anchor != null && anchor.isInsideVehicle()) {
            anchor.leaveVehicle();
        }
    }

    public Location location() {
        return anchor == null || !anchor.isValid() ? null : anchor.getLocation();
    }

    public boolean valid() {
        return anchor != null && anchor.isValid();
    }

    public void lookTowards(Location target) {
        if (!valid() || target == null) {
            return;
        }
        Location here = anchor.getLocation();
        double dx = target.getX() - here.getX();
        double dz = target.getZ() - here.getZ();
        float yaw = (float) Math.toDegrees(Math.atan2(-dx, dz));
        Location loc = here.clone();
        loc.setYaw(yaw);
        loc.setPitch(0f);
        anchor.teleport(loc);
    }

    public void updateCounter(int thrown, int planned) {
        if (counterTag == null || !counterTag.isValid()) {
            return;
        }
        String raw = plugin.getConfig().getString("event.hologram-counter", "&eKlucze dzisiaj: &f%thrown%&7/&f%planned%");
        counterTag.text(Text.parse(raw, Map.of(
                "thrown", String.valueOf(thrown),
                "planned", String.valueOf(planned)
        )));
    }

    public void playThrowAnimation(Runnable onRelease) {
        if (!valid() || throwing) {
            if (onRelease != null) {
                onRelease.run();
            }
            return;
        }
        throwing = true;
        int raise = Math.max(1, plugin.getConfig().getInt("keys.arm-raise-ticks", 6));
        int release = Math.max(1, plugin.getConfig().getInt("keys.arm-release-ticks", 5));
        if (hand != null && hand.isValid()) {
            hand.setInterpolationDelay(0);
            hand.setInterpolationDuration(raise);
            hand.setTransformation(handPose(-55f));
        }
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (hand != null && hand.isValid()) {
                hand.setInterpolationDelay(0);
                hand.setInterpolationDuration(release);
                hand.setTransformation(handPose(70f));
            }
        }, raise);
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (onRelease != null) {
                onRelease.run();
            }
            if (hand != null && hand.isValid()) {
                hand.setInterpolationDelay(0);
                hand.setInterpolationDuration(4);
                hand.setTransformation(handPose(0f));
            }
            throwing = false;
        }, raise + release);
    }

    public void remove() {
        if (followTask != null) {
            followTask.cancel();
            followTask = null;
        }
        remove(body);
        remove(hand);
        remove(nameTag);
        remove(counterTag);
        remove(anchor);
        body = null;
        hand = null;
        nameTag = null;
        counterTag = null;
        anchor = null;
        plugin.data().entities(List.of());
    }

    public List<UUID> ids() {
        List<UUID> ids = new ArrayList<>();
        add(ids, anchor);
        add(ids, body);
        add(ids, hand);
        add(ids, nameTag);
        add(ids, counterTag);
        return ids;
    }

    private void syncDisplays() {
        if (!valid()) {
            return;
        }
        Location base = anchor.getLocation();
        teleport(body, base.clone().add(0, 1.0, 0));
        teleport(hand, offset(base, 0.42, 1.38, 0.22));
        teleport(nameTag, base.clone().add(0, 2.55, 0));
        teleport(counterTag, base.clone().add(0, 2.28, 0));
    }

    private Location offset(Location base, double forward, double y, double right) {
        Location loc = base.clone().add(0, y, 0);
        loc.add(base.getDirection().setY(0).normalize().multiply(forward));
        loc.add(new org.bukkit.util.Vector(-base.getDirection().getZ(), 0, base.getDirection().getX()).normalize().multiply(right));
        loc.setYaw(base.getYaw());
        loc.setPitch(base.getPitch());
        return loc;
    }

    private Transformation handPose(float pitchDeg) {
        Quaternionf rot = new Quaternionf().rotateX((float) Math.toRadians(pitchDeg)).rotateY((float) Math.toRadians(90));
        return new Transformation(new Vector3f(0f, 0f, 0f), rot, new Vector3f(0.45f, 0.45f, 0.45f), new Quaternionf());
    }

    private ItemDisplay spawnDisplay(Location location, ItemStack stack, String tag) {
        return location.getWorld().spawn(location, ItemDisplay.class, display -> {
            display.setItemStack(stack);
            display.setItemDisplayTransform(ItemDisplay.ItemDisplayTransform.FIXED);
            display.setBillboard(Display.Billboard.FIXED);
            display.setBrightness(new Display.Brightness(15, 15));
            display.setShadowRadius(0f);
            display.setPersistent(true);
            display.setTeleportDuration(1);
            tag(display, tag);
        });
    }

    private TextDisplay spawnText(Location location, String text, String tag) {
        return location.getWorld().spawn(location, TextDisplay.class, display -> {
            display.text(Text.parse(text));
            display.setBillboard(Display.Billboard.CENTER);
            display.setSeeThrough(true);
            display.setShadowed(true);
            display.setBackgroundColor(Color.fromARGB(90, 10, 8, 0));
            display.setPersistent(true);
            display.setTeleportDuration(1);
            tag(display, tag);
        });
    }

    private void tag(Entity entity, String value) {
        entity.getPersistentDataContainer().set(plugin.entityTypeKey(), PersistentDataType.STRING, value);
    }

    private static void teleport(Entity entity, Location location) {
        if (entity != null && entity.isValid()) {
            entity.teleport(location);
        }
    }

    private static void remove(Entity entity) {
        if (entity != null && entity.isValid()) {
            entity.remove();
        }
    }

    private static void add(List<UUID> ids, Entity entity) {
        if (entity != null) {
            ids.add(entity.getUniqueId());
        }
    }
}

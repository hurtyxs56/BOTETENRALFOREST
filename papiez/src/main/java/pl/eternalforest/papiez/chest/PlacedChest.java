package pl.eternalforest.papiez.chest;

import org.bukkit.Location;
import org.bukkit.entity.Display;
import org.bukkit.entity.Entity;
import org.bukkit.entity.Interaction;
import org.bukkit.entity.ItemDisplay;
import org.bukkit.inventory.ItemStack;
import org.bukkit.persistence.PersistentDataType;
import org.bukkit.util.Transformation;
import org.joml.Quaternionf;
import org.joml.Vector3f;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.item.ItemFactory;

import java.util.UUID;

public final class PlacedChest {
    private final UUID interactionId;
    private final UUID bodyId;
    private final UUID lidId;
    private final Location location;

    public PlacedChest(UUID interactionId, UUID bodyId, UUID lidId, Location location) {
        this.interactionId = interactionId;
        this.bodyId = bodyId;
        this.lidId = lidId;
        this.location = location;
    }

    public UUID interactionId() {
        return interactionId;
    }

    public UUID bodyId() {
        return bodyId;
    }

    public UUID lidId() {
        return lidId;
    }

    public Location location() {
        return location;
    }

    public boolean matches(Entity entity) {
        UUID id = entity.getUniqueId();
        return id.equals(interactionId) || id.equals(bodyId) || id.equals(lidId);
    }

    public static PlacedChest spawn(PapiezPlugin plugin, Location location) {
        Location base = location.clone();
        base.setPitch(0f);
        Interaction interaction = base.getWorld().spawn(base.clone().add(0, 0.05, 0), Interaction.class, entity -> {
            entity.setInteractionWidth(1.15f);
            entity.setInteractionHeight(1.05f);
            entity.setResponsive(true);
            entity.setPersistent(true);
            entity.getPersistentDataContainer().set(plugin.entityTypeKey(), PersistentDataType.STRING, "pope-chest");
        });
        ItemDisplay body = display(plugin, base.clone().add(0, 0.45, 0),
                plugin.items().displayModel("items.chest-body-model", org.bukkit.Material.GOLD_INGOT), "pope-chest-body");
        ItemDisplay lid = display(plugin, base.clone().add(0, 0.92, 0),
                plugin.items().displayModel("items.chest-lid-model", org.bukkit.Material.GOLD_NUGGET), "pope-chest-lid");
        lid.setTransformation(new Transformation(new Vector3f(), new Quaternionf(), new Vector3f(1f, 1f, 1f), new Quaternionf()));
        return new PlacedChest(interaction.getUniqueId(), body.getUniqueId(), lid.getUniqueId(), base);
    }

    public void animateOpen(PapiezPlugin plugin) {
        Entity lidEntity = org.bukkit.Bukkit.getEntity(lidId);
        if (lidEntity instanceof ItemDisplay lid) {
            lid.setInterpolationDelay(0);
            lid.setInterpolationDuration(Math.max(4, plugin.getConfig().getInt("chest.open-animation-ticks", 14)));
            Quaternionf rot = new Quaternionf().rotateX((float) Math.toRadians(-80));
            lid.setTransformation(new Transformation(new Vector3f(0f, 0.12f, -0.22f), rot, new Vector3f(1f, 1f, 1f), new Quaternionf()));
        }
        Entity bodyEntity = org.bukkit.Bukkit.getEntity(bodyId);
        if (bodyEntity instanceof ItemDisplay body) {
            ItemStack open = plugin.items().displayModel("items.chest-open-model", org.bukkit.Material.GOLD_INGOT);
            plugin.getServer().getScheduler().runTaskLater(plugin, () -> {
                if (body.isValid()) {
                    body.setItemStack(open);
                }
            }, plugin.getConfig().getInt("chest.open-animation-ticks", 14));
        }
    }

    public void remove() {
        remove(interactionId);
        remove(bodyId);
        remove(lidId);
    }

    private static void remove(UUID id) {
        Entity entity = org.bukkit.Bukkit.getEntity(id);
        if (entity != null) {
            entity.remove();
        }
    }

    private static ItemDisplay display(PapiezPlugin plugin, Location location, ItemStack stack, String tag) {
        return location.getWorld().spawn(location, ItemDisplay.class, entity -> {
            entity.setItemStack(stack);
            entity.setItemDisplayTransform(ItemDisplay.ItemDisplayTransform.FIXED);
            entity.setBillboard(Display.Billboard.FIXED);
            entity.setBrightness(new Display.Brightness(15, 15));
            entity.setPersistent(true);
            entity.getPersistentDataContainer().set(plugin.entityTypeKey(), PersistentDataType.STRING, tag);
        });
    }
}

package pl.eternalforest.papiez.key;

import net.kyori.adventure.text.Component;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.entity.Item;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;
import org.bukkit.util.Vector;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.util.Effects;
import pl.eternalforest.papiez.util.Text;
import pl.eternalforest.papiez.util.WeightedRoll;

import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

public final class KeyThrowService {
    private final PapiezPlugin plugin;

    public KeyThrowService(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    public void throwFromPope() {
        Location origin = throwOrigin();
        if (origin == null) {
            return;
        }
        Vector direction = origin.getDirection();
        if (direction.lengthSquared() < 0.01) {
            direction = new Vector(0, 0, 1);
        }
        spawnDroppedKey(origin.clone().add(0, 1.35, 0).add(direction.clone().normalize().multiply(0.55)), direction);
    }

    public void throwFromPlayer(Player player, Item dropped) {
        enhance(player.getLocation(), dropped);
    }

    public Item spawnDroppedKey(Location location, Vector direction) {
        ItemStack stack = plugin.items().key(1);
        Vector velocity = direction.clone().normalize();
        double power = plugin.getConfig().getDouble("keys.throw-power", 0.48);
        double up = plugin.getConfig().getDouble("keys.throw-upward", 0.26);
        ThreadLocalRandom random = ThreadLocalRandom.current();
        velocity.multiply(power);
        velocity.setX(velocity.getX() + (random.nextDouble() - 0.5) * 0.08);
        velocity.setZ(velocity.getZ() + (random.nextDouble() - 0.5) * 0.08);
        velocity.setY(Math.max(up, velocity.getY() * 0.25 + up));
        Item item = location.getWorld().dropItem(location, stack, dropped -> {
            dropped.setVelocity(velocity);
            dropped.setPickupDelay(plugin.getConfig().getInt("keys.pickup-delay-ticks", 30));
            dropped.setCanMobPickup(false);
            dropped.setThrower(null);
        });
        enhance(location, item);
        plugin.events().onKeyThrown(1);
        return item;
    }

    public void enhance(Location origin, Item dropped) {
        Effects.playSound(plugin, origin, "sounds.throw");
        Effects.playSound(plugin, origin, "sounds.throw-whoosh");
        Effects.spawn(plugin, origin, "particles.throw");
        Effects.spawn(plugin, origin.clone().add(0, 0.4, 0), "particles.throw-burst");
        int thrown = plugin.data().thrown();
        int planned = Math.max(1, plugin.data().planned());
        Map<String, String> vars = Map.of(
                "thrown", String.valueOf(Math.min(thrown + 1, planned)),
                "planned", String.valueOf(planned),
                "amount", "1",
                "keys_word", WeightedRoll.keyWord(1)
        );
        Component action = Text.parse(plugin.getConfig().getString("messages.actionbar", "&6Klucze dzisiaj: &e%thrown%&7/&e%planned%"), vars);
        double radius = plugin.getConfig().getDouble("event.broadcast-radius", 80);
        double radiusSq = radius * radius;
        if (origin.getWorld() != null) {
            for (Player player : origin.getWorld().getPlayers()) {
                if (player.getLocation().distanceSquared(origin) <= radiusSq) {
                    player.sendActionBar(action);
                    plugin.messages().send(player, "throw-one", vars);
                }
            }
        }
        if (dropped != null && dropped.isValid()) {
            dropped.setGlowing(plugin.getConfig().getBoolean("items.key.glow", true));
        }
        Bukkit.getScheduler().runTaskLater(plugin, () -> {
            if (dropped != null && dropped.isValid()) {
                dropped.setGlowing(false);
            }
        }, 40L);
    }

    public Location throwOrigin() {
        Location key = plugin.data().keyDrop();
        if (key != null) {
            return key.clone();
        }
        if (plugin.events().pope().valid()) {
            return plugin.events().pope().location();
        }
        return plugin.data().spawn();
    }
}

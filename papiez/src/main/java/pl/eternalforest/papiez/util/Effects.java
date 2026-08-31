package pl.eternalforest.papiez.util;

import org.bukkit.Location;
import org.bukkit.Particle;
import org.bukkit.SoundCategory;
import org.bukkit.entity.Player;
import pl.eternalforest.papiez.PapiezPlugin;

import java.util.Locale;

public final class Effects {
    private Effects() {
    }

    public static void playSound(PapiezPlugin plugin, Location location, String configPath) {
        if (location == null || location.getWorld() == null) {
            return;
        }
        if (!plugin.getConfig().getBoolean(configPath + ".enabled", true)) {
            return;
        }
        String raw = plugin.getConfig().getString(configPath + ".sound", "");
        if (raw == null || raw.isBlank()) {
            return;
        }
        float volume = (float) plugin.getConfig().getDouble(configPath + ".volume", 1.0);
        float pitch = (float) plugin.getConfig().getDouble(configPath + ".pitch", 1.0);
        double radius = plugin.getConfig().getDouble(configPath + ".radius", 24);
        String sound = normalizeSound(raw);
        double radiusSq = radius * radius;
        for (Player player : location.getWorld().getPlayers()) {
            if (player.getLocation().distanceSquared(location) <= radiusSq) {
                player.playSound(location, sound, SoundCategory.MASTER, volume, pitch);
            }
        }
    }

    public static void playGui(PapiezPlugin plugin, Player player) {
        if (player == null || !plugin.getConfig().getBoolean("sounds.gui.enabled", true)) {
            return;
        }
        String sound = normalizeSound(plugin.getConfig().getString("sounds.gui.sound", "minecraft:ui.button.click"));
        float volume = (float) plugin.getConfig().getDouble("sounds.gui.volume", 0.4);
        float pitch = (float) plugin.getConfig().getDouble("sounds.gui.pitch", 1.2);
        player.playSound(player.getLocation(), sound, SoundCategory.MASTER, volume, pitch);
    }

    public static void spawn(PapiezPlugin plugin, Location location, String configPath) {
        if (location == null || location.getWorld() == null) {
            return;
        }
        if (!plugin.getConfig().getBoolean(configPath + ".enabled", true)) {
            return;
        }
        String name = plugin.getConfig().getString(configPath + ".particle", "END_ROD");
        Particle particle = particle(name);
        if (particle == null) {
            return;
        }
        int count = plugin.getConfig().getInt(configPath + ".count", 12);
        double extra = plugin.getConfig().getDouble(configPath + ".extra", 0.02);
        location.getWorld().spawnParticle(particle, location.clone().add(0, 1.0, 0), count, 0.35, 0.55, 0.35, extra);
    }

    public static String normalizeSound(String raw) {
        if (raw == null || raw.isBlank()) {
            return "minecraft:entity.item.pickup";
        }
        String trimmed = raw.trim();
        if (trimmed.contains(":")) {
            return trimmed;
        }
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.startsWith("music_disc_")) {
            return "minecraft:music_disc." + lower.substring("music_disc_".length());
        }
        return "minecraft:" + lower.replace('_', '.');
    }

    public static Particle particle(String name) {
        if (name == null || name.isBlank()) {
            return Particle.END_ROD;
        }
        String key = name.trim().toUpperCase(Locale.ROOT).replace('.', '_');
        try {
            return Particle.valueOf(key);
        } catch (IllegalArgumentException ignored) {
            return Particle.END_ROD;
        }
    }
}

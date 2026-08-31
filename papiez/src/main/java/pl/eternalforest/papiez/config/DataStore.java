package pl.eternalforest.papiez.config;

import org.bukkit.Location;
import org.bukkit.configuration.file.FileConfiguration;
import org.bukkit.configuration.file.YamlConfiguration;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.util.Locations;
import pl.eternalforest.papiez.util.WarsawTime;

import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.logging.Level;

public final class DataStore {
    private final PapiezPlugin plugin;
    private final File file;
    private FileConfiguration data;

    public DataStore(PapiezPlugin plugin) {
        this.plugin = plugin;
        this.file = new File(plugin.getDataFolder(), "data.yml");
        reload();
    }

    public void reload() {
        if (!file.exists()) {
            plugin.getDataFolder().mkdirs();
            try {
                file.createNewFile();
            } catch (IOException exception) {
                plugin.getLogger().log(Level.SEVERE, "Nie można utworzyć data.yml", exception);
            }
        }
        data = YamlConfiguration.loadConfiguration(file);
    }

    public void save() {
        try {
            data.save(file);
        } catch (IOException exception) {
            plugin.getLogger().log(Level.SEVERE, "Nie można zapisać data.yml", exception);
        }
    }

    public FileConfiguration raw() {
        return data;
    }

    public Location spawn() {
        return Locations.read(data, "locations.spawn");
    }

    public Location boatStart() {
        return Locations.read(data, "locations.boat-start");
    }

    public Location boatEnd() {
        return Locations.read(data, "locations.boat-end");
    }

    public Location keyDrop() {
        return Locations.read(data, "locations.key-drop");
    }

    public void spawn(Location location) {
        Locations.write(data, "locations.spawn", location);
        save();
    }

    public void boatStart(Location location) {
        Locations.write(data, "locations.boat-start", location);
        save();
    }

    public void boatEnd(Location location) {
        Locations.write(data, "locations.boat-end", location);
        save();
    }

    public void keyDrop(Location location) {
        Locations.write(data, "locations.key-drop", location);
        save();
    }

    public String dailyDate() {
        return data.getString("daily.date", "");
    }

    public void ensureToday() {
        String today = WarsawTime.todayIso(plugin);
        if (!today.equals(dailyDate())) {
            data.set("daily.date", today);
            data.set("daily.planned", 0);
            data.set("daily.thrown", 0);
            data.set("daily.completed", false);
            data.set("event.running", false);
            data.set("event.phase", "IDLE");
            save();
        }
    }

    public int planned() {
        return data.getInt("daily.planned", 0);
    }

    public int thrown() {
        return data.getInt("daily.thrown", 0);
    }

    public boolean completed() {
        return data.getBoolean("daily.completed", false);
    }

    public void planned(int value) {
        data.set("daily.planned", value);
        data.set("daily.date", WarsawTime.todayIso(plugin));
        save();
    }

    public void thrown(int value) {
        data.set("daily.thrown", value);
        save();
    }

    public void completed(boolean value) {
        data.set("daily.completed", value);
        save();
    }

    public void running(boolean value) {
        data.set("event.running", value);
        save();
    }

    public boolean running() {
        return data.getBoolean("event.running", false);
    }

    public void phase(String phase) {
        data.set("event.phase", phase);
        save();
    }

    public String phase() {
        return data.getString("event.phase", "IDLE");
    }

    public void entities(List<UUID> ids) {
        List<String> raw = new ArrayList<>();
        for (UUID id : ids) {
            raw.add(id.toString());
        }
        data.set("event.entities", raw);
        save();
    }

    public List<UUID> entities() {
        List<UUID> out = new ArrayList<>();
        for (String raw : data.getStringList("event.entities")) {
            try {
                out.add(UUID.fromString(raw));
            } catch (IllegalArgumentException ignored) {
                // skip
            }
        }
        return out;
    }

    public void boatId(UUID uuid) {
        data.set("event.boat", uuid == null ? null : uuid.toString());
        save();
    }

    public UUID boatId() {
        String raw = data.getString("event.boat", "");
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }
}

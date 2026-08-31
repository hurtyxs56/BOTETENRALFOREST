package pl.eternalforest.papiez.util;

import org.bukkit.configuration.file.FileConfiguration;
import pl.eternalforest.papiez.PapiezPlugin;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;

public final class WarsawTime {
    private WarsawTime() {
    }

    public static ZoneId zone(PapiezPlugin plugin) {
        String id = plugin.getConfig().getString("timezone", "Europe/Warsaw");
        try {
            return ZoneId.of(id);
        } catch (Exception ignored) {
            return ZoneId.of("Europe/Warsaw");
        }
    }

    public static ZonedDateTime now(PapiezPlugin plugin) {
        return ZonedDateTime.now(zone(plugin));
    }

    public static LocalDate today(PapiezPlugin plugin) {
        return now(plugin).toLocalDate();
    }

    public static String todayIso(PapiezPlugin plugin) {
        return today(plugin).toString();
    }

    public static LocalTime eventTime(FileConfiguration config) {
        int hour = Math.clamp(config.getInt("event.hour", 21), 0, 23);
        int minute = Math.clamp(config.getInt("event.minute", 37), 0, 59);
        return LocalTime.of(hour, minute);
    }

    public static String nextStartLabel(PapiezPlugin plugin) {
        ZonedDateTime now = now(plugin);
        LocalTime target = eventTime(plugin.getConfig());
        ZonedDateTime next = now.with(target).withSecond(0).withNano(0);
        if (!next.isAfter(now)) {
            next = next.plusDays(1);
        }
        return next.format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")) + " " + zone(plugin).getId();
    }

    public static boolean isEventMinute(PapiezPlugin plugin) {
        ZonedDateTime now = now(plugin);
        LocalTime target = eventTime(plugin.getConfig());
        return now.getHour() == target.getHour() && now.getMinute() == target.getMinute();
    }
}

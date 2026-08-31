package pl.chatfixer;

import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.minimessage.MiniMessage;
import org.bukkit.Bukkit;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.configuration.file.FileConfiguration;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.entity.Player;

import java.io.File;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.logging.Level;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

final class SwearManager {

    private static final Locale PL = Locale.forLanguageTag("pl-PL");
    private static final Pattern NON_LETTER = Pattern.compile("[^a-z]");
    private static final MiniMessage MINI = MiniMessage.miniMessage();

    private final ChatFixer plugin;
    private final Map<UUID, Record> records = new ConcurrentHashMap<>();
    private final Map<String, Integer> words = new HashMap<>();
    private final Map<Integer, Duration> muteByPoints = new HashMap<>();
    private final Map<Integer, ExtraAction> extraByStrikes = new HashMap<>();

    private boolean enabled;
    private String bypassPermission;
    private String notifyPermission;
    private Set<String> filterCommands = Set.of();
    private File dataFile;

    SwearManager(ChatFixer plugin) {
        this.plugin = plugin;
    }

    void reload() {
        FileConfiguration config = plugin.getConfig();
        enabled = config.getBoolean("swear-filter.enabled", true);
        bypassPermission = config.getString("swear-filter.bypass-permission", "chatfixer.swear.bypass");
        notifyPermission = config.getString("swear-filter.notify-permission", "chatfixer.swear.notify");
        filterCommands = config.getStringList("swear-filter.filter-commands").stream()
                .map(value -> value.toLowerCase(Locale.ROOT))
                .collect(Collectors.toUnmodifiableSet());
        if (filterCommands.isEmpty()) {
            filterCommands = Set.of("msg", "tell", "w", "whisper", "r", "m", "pm", "message", "essentials:msg", "essentials:tell");
        }

        words.clear();
        ConfigurationSection wordSection = config.getConfigurationSection("swear-filter.words");
        if (wordSection != null) {
            for (String key : wordSection.getKeys(false)) {
                String normalized = compact(key);
                if (normalized.length() < 3) {
                    continue;
                }
                int points = Math.max(1, Math.min(9, wordSection.getInt(key, 1)));
                words.put(normalized, points);
            }
        }
        if (words.isEmpty()) {
            builtinWords().forEach((word, points) -> {
                String normalized = compact(word);
                if (normalized.length() >= 3) {
                    words.put(normalized, points);
                }
            });
        }

        muteByPoints.clear();
        ConfigurationSection muteSection = config.getConfigurationSection("swear-filter.mute-by-points");
        if (muteSection != null) {
            for (String key : muteSection.getKeys(false)) {
                try {
                    int points = Integer.parseInt(key);
                    muteByPoints.put(points, parseDuration(muteSection.getString(key), Duration.ofMinutes(5)));
                } catch (NumberFormatException ignored) {
                    // pomin
                }
            }
        }
        if (muteByPoints.isEmpty()) {
            muteByPoints.put(1, Duration.ofSeconds(30));
            muteByPoints.put(2, Duration.ofMinutes(1));
            muteByPoints.put(3, Duration.ofMinutes(5));
            muteByPoints.put(4, Duration.ofMinutes(10));
            muteByPoints.put(5, Duration.ofMinutes(15));
            muteByPoints.put(6, Duration.ofMinutes(30));
            muteByPoints.put(7, Duration.ofHours(1));
            muteByPoints.put(8, Duration.ofHours(3));
            muteByPoints.put(9, Duration.ofHours(12));
        }

        extraByStrikes.clear();
        ConfigurationSection extraSection = config.getConfigurationSection("swear-filter.extra-punishments");
        if (extraSection != null) {
            for (String key : extraSection.getKeys(false)) {
                try {
                    extraByStrikes.put(Integer.parseInt(key), ExtraAction.parse(extraSection.getString(key, "kick")));
                } catch (NumberFormatException ignored) {
                    // pomin
                }
            }
        }
        if (extraByStrikes.isEmpty()) {
            extraByStrikes.put(3, ExtraAction.parse("kick"));
            extraByStrikes.put(5, ExtraAction.parse("tempban 1d"));
            extraByStrikes.put(8, ExtraAction.parse("tempban 7d"));
            extraByStrikes.put(12, ExtraAction.parse("ban"));
        }

        loadRecords();
    }

    boolean isCommandFiltered(String label) {
        String clean = label.toLowerCase(Locale.ROOT);
        int colon = clean.indexOf(':');
        if (colon >= 0) {
            clean = clean.substring(colon + 1);
        }
        return filterCommands.contains(label.toLowerCase(Locale.ROOT)) || filterCommands.contains(clean);
    }

    boolean handle(Player player, String text) {
        if (!enabled || player == null) {
            return false;
        }
        if (player.hasPermission(bypassPermission)) {
            return false;
        }
        Record record = records.computeIfAbsent(player.getUniqueId(), ignored -> new Record(player.getName()));
        record.name = player.getName();

        if (isMuted(record)) {
            try {
                send(player, "muted", Map.of(
                        "duration", formatDuration(Duration.between(Instant.now(), Instant.ofEpochMilli(record.mutedUntil)))
                ));
            } catch (Exception exception) {
                plugin.getLogger().log(Level.WARNING, "Nie udalo sie wyslac komunikatu o wyciszeniu.", exception);
            }
            return true;
        }

        int points = score(text);
        if (points <= 0) {
            return false;
        }

        int capped = Math.max(1, Math.min(9, points));
        Duration mute = muteDurationFor(capped);
        record.points += points;
        record.strikes += 1;
        record.mutedUntil = Instant.now().plus(mute).toEpochMilli();
        record.lastSwear = System.currentTimeMillis();
        scheduleSave();

        try {
            send(player, "blocked", Map.of(
                    "points", String.valueOf(points),
                    "duration", formatDuration(mute),
                    "strikes", String.valueOf(record.strikes)
            ));
            notifyStaff(player, points, mute, record.strikes);
        } catch (Exception exception) {
            plugin.getLogger().log(Level.WARNING, "Nie udalo sie wyslac komunikatu o przeklenstwie.", exception);
        }

        ExtraAction extra = extraByStrikes.get(record.strikes);
        if (extra != null) {
            Bukkit.getScheduler().runTask(plugin, () -> applyExtra(player, extra));
        }
        return true;
    }

    boolean unmute(UUID uuid) {
        Record record = records.get(uuid);
        if (record == null || !isMuted(record)) {
            return false;
        }
        record.mutedUntil = 0;
        scheduleSave();
        return true;
    }

    void reset(UUID uuid) {
        records.remove(uuid);
        scheduleSave();
    }

    String infoLine(UUID uuid) {
        Record record = records.get(uuid);
        if (record == null) {
            return "Brak wpisu (0 pkt, 0 wpadki, czat odblokowany).";
        }
        String mute = isMuted(record)
                ? formatDuration(Duration.between(Instant.now(), Instant.ofEpochMilli(record.mutedUntil)))
                : "brak";
        return "Punkty: " + record.points + " | Wpadki: " + record.strikes + " | Wyciszenie: " + mute;
    }

    void save() {
        if (dataFile == null) {
            return;
        }
        YamlConfiguration yaml = new YamlConfiguration();
        for (Map.Entry<UUID, Record> entry : records.entrySet()) {
            String path = "players." + entry.getKey();
            Record record = entry.getValue();
            yaml.set(path + ".name", record.name);
            yaml.set(path + ".points", record.points);
            yaml.set(path + ".strikes", record.strikes);
            yaml.set(path + ".muted-until", record.mutedUntil);
            yaml.set(path + ".last-swear", record.lastSwear);
        }
        try {
            yaml.save(dataFile);
        } catch (IOException exception) {
            plugin.getLogger().log(Level.WARNING, "Nie udalo sie zapisac danych przeklenstw.", exception);
        }
    }

    private void loadRecords() {
        records.clear();
        dataFile = new File(plugin.getDataFolder(), "swears.yml");
        if (!dataFile.exists()) {
            return;
        }
        YamlConfiguration yaml = YamlConfiguration.loadConfiguration(dataFile);
        ConfigurationSection section = yaml.getConfigurationSection("players");
        if (section == null) {
            return;
        }
        for (String key : section.getKeys(false)) {
            try {
                UUID uuid = UUID.fromString(key);
                ConfigurationSection row = section.getConfigurationSection(key);
                if (row == null) {
                    continue;
                }
                Record record = new Record(row.getString("name", key));
                record.points = row.getInt("points");
                record.strikes = row.getInt("strikes");
                record.mutedUntil = row.getLong("muted-until");
                record.lastSwear = row.getLong("last-swear");
                records.put(uuid, record);
            } catch (IllegalArgumentException ignored) {
                // pomin
            }
        }
    }

    private int score(String text) {
        String compact = compact(text);
        String spaced = spaced(text);
        if (compact.length() < 3) {
            return 0;
        }
        int total = 0;
        for (Map.Entry<String, Integer> entry : words.entrySet()) {
            String word = entry.getKey();
            if (word.length() < 3) {
                continue;
            }
            if (wordMatches(compact, spaced, word)) {
                total += entry.getValue();
            }
        }
        return total;
    }

    private static boolean wordMatches(String compact, String spaced, String word) {
        if (word.length() <= 3) {
            if (compact.equals(word)) {
                return true;
            }
            for (String token : spaced.split(" +")) {
                if (token.equals(word)) {
                    return true;
                }
            }
            return false;
        }
        return compact.contains(word);
    }

    private Duration muteDurationFor(int points) {
        Duration found = muteByPoints.get(points);
        if (found != null) {
            return found;
        }
        return muteByPoints.entrySet().stream()
                .filter(entry -> entry.getKey() <= points)
                .max(Comparator.comparingInt(Map.Entry::getKey))
                .map(Map.Entry::getValue)
                .orElse(Duration.ofMinutes(5));
    }

    private void applyExtra(Player player, ExtraAction extra) {
        if (!player.isOnline()) {
            return;
        }
        String reason = "Przeklenstwa";
        switch (extra.type()) {
            case KICK -> player.kick(message("kicked", Map.of()));
            case TEMPBAN -> {
                Date expires = Date.from(Instant.now().plus(extra.duration()));
                Bukkit.getBanList(org.bukkit.BanList.Type.NAME).addBan(player.getName(), reason, expires, "ChatFixer");
                player.kick(message("tempbanned", Map.of("duration", formatDuration(extra.duration()))));
            }
            case BAN -> {
                Bukkit.getBanList(org.bukkit.BanList.Type.NAME).addBan(player.getName(), reason, (Date) null, "ChatFixer");
                player.kick(message("banned", Map.of()));
            }
        }
    }

    private void notifyStaff(Player player, int points, Duration mute, int strikes) {
        Component staff = message("staff-notify", Map.of(
                "player", player.getName(),
                "points", String.valueOf(points),
                "duration", formatDuration(mute),
                "strikes", String.valueOf(strikes)
        ));
        plugin.getLogger().info(player.getName() + " przeklenstwo +" + points + " pkt, mute " + formatDuration(mute) + ", wpadka " + strikes);
        for (Player online : Bukkit.getOnlinePlayers()) {
            if (online.hasPermission(notifyPermission) || online.isOp()) {
                online.sendMessage(staff);
            }
        }
    }

    private void send(Player player, String key, Map<String, String> replacements) {
        player.sendMessage(message(key, replacements));
    }

    private Component message(String key, Map<String, String> replacements) {
        String raw = plugin.getConfig().getString("swear-filter.messages." + key, key);
        String prefix = plugin.getConfig().getString("swear-filter.messages.prefix", "<red><bold>Czat</bold></red> ");
        if (!key.equals("prefix") && !raw.startsWith(prefix)) {
            raw = prefix + raw;
        }
        for (Map.Entry<String, String> entry : replacements.entrySet()) {
            raw = raw.replace("{" + entry.getKey() + "}", entry.getValue());
        }
        try {
            return MINI.deserialize(raw);
        } catch (Exception exception) {
            return Component.text(raw.replaceAll("<[^>]+>", ""));
        }
    }

    private void scheduleSave() {
        Bukkit.getScheduler().runTask(plugin, this::save);
    }

    private static boolean isMuted(Record record) {
        return record.mutedUntil > System.currentTimeMillis();
    }

    static String compact(String input) {
        if (input == null || input.isEmpty()) {
            return "";
        }
        String value = fold(input);
        value = NON_LETTER.matcher(value).replaceAll("");
        return collapseRepeats(value);
    }

    static String spaced(String input) {
        if (input == null || input.isEmpty()) {
            return "";
        }
        String value = NON_LETTER.matcher(fold(input)).replaceAll(" ").trim();
        if (value.isEmpty()) {
            return "";
        }
        StringBuilder out = new StringBuilder();
        for (String token : value.split(" +")) {
            if (token.isEmpty()) {
                continue;
            }
            if (out.length() > 0) {
                out.append(' ');
            }
            out.append(collapseRepeats(token));
        }
        return out.toString();
    }

    static String normalize(String input) {
        return compact(input);
    }

    private static String fold(String input) {
        String value = input.toLowerCase(PL);
        return value
                .replace('ą', 'a').replace('ć', 'c').replace('ę', 'e')
                .replace('ł', 'l').replace('ń', 'n').replace('ó', 'o')
                .replace('ś', 's').replace('ź', 'z').replace('ż', 'z')
                .replace('@', 'a').replace('4', 'a').replace('3', 'e')
                .replace('0', 'o').replace('$', 's').replace('5', 's')
                .replace('1', 'i').replace('!', 'i');
    }

    private static String collapseRepeats(String value) {
        return value.replaceAll("(.)\\1+", "$1");
    }

    static Duration parseDuration(String raw, Duration fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        String value = raw.trim().toLowerCase(Locale.ROOT);
        try {
            if (value.endsWith("ms")) {
                return Duration.ofMillis(Long.parseLong(value.substring(0, value.length() - 2)));
            }
            char unit = value.charAt(value.length() - 1);
            long amount = Long.parseLong(value.substring(0, value.length() - 1));
            return switch (unit) {
                case 's' -> Duration.ofSeconds(amount);
                case 'm' -> Duration.ofMinutes(amount);
                case 'h' -> Duration.ofHours(amount);
                case 'd' -> Duration.ofDays(amount);
                default -> fallback;
            };
        } catch (RuntimeException ignored) {
            return fallback;
        }
    }

    static String formatDuration(Duration duration) {
        if (duration == null || duration.isNegative() || duration.isZero()) {
            return "0 s";
        }
        long seconds = duration.getSeconds();
        long days = seconds / 86400;
        seconds %= 86400;
        long hours = seconds / 3600;
        seconds %= 3600;
        long minutes = seconds / 60;
        seconds %= 60;
        StringBuilder out = new StringBuilder();
        if (days > 0) {
            out.append(days).append(" d ");
        }
        if (hours > 0) {
            out.append(hours).append(" godz. ");
        }
        if (minutes > 0) {
            out.append(minutes).append(" min ");
        }
        if (seconds > 0 || out.isEmpty()) {
            out.append(seconds).append(" s");
        }
        return out.toString().trim();
    }

    static Map<String, Integer> builtinWords() {
        Map<String, Integer> defaults = new HashMap<>();
        defaults.put("kurwa", 5);
        defaults.put("kurwy", 5);
        defaults.put("skurwysyn", 8);
        defaults.put("skurwiel", 7);
        defaults.put("chuj", 4);
        defaults.put("jebac", 6);
        defaults.put("jebany", 6);
        defaults.put("pierdol", 5);
        defaults.put("pierdolic", 5);
        defaults.put("spierdalaj", 7);
        defaults.put("spierdol", 6);
        defaults.put("cipa", 4);
        defaults.put("pizda", 6);
        defaults.put("suka", 3);
        defaults.put("debil", 2);
        defaults.put("idiota", 1);
        defaults.put("debilu", 2);
        defaults.put("dupa", 1);
        defaults.put("cholera", 1);
        defaults.put("kutas", 4);
        defaults.put("fuck", 4);
        defaults.put("shit", 2);
        defaults.put("bitch", 4);
        defaults.put("asshole", 5);
        return defaults;
    }

    private record ExtraAction(Type type, Duration duration) {
        enum Type { KICK, TEMPBAN, BAN }

        static ExtraAction parse(String raw) {
            if (raw == null || raw.isBlank()) {
                return new ExtraAction(Type.KICK, Duration.ZERO);
            }
            String[] parts = raw.trim().split("\\s+", 2);
            String action = parts[0].toLowerCase(Locale.ROOT);
            if (action.equals("ban") || action.equals("permban")) {
                return new ExtraAction(Type.BAN, Duration.ZERO);
            }
            if (action.equals("tempban") || action.equals("tban")) {
                Duration duration = parts.length > 1 ? parseDuration(parts[1], Duration.ofDays(1)) : Duration.ofDays(1);
                return new ExtraAction(Type.TEMPBAN, duration);
            }
            return new ExtraAction(Type.KICK, Duration.ZERO);
        }
    }

    private static final class Record {
        String name;
        int points;
        int strikes;
        long mutedUntil;
        long lastSwear;

        Record(String name) {
            this.name = name;
        }
    }
}

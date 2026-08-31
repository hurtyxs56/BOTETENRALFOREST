package pl.chatfixer;

import io.papermc.paper.event.player.AsyncChatEvent;
import me.clip.placeholderapi.PlaceholderAPI;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.minimessage.MiniMessage;
import net.kyori.adventure.text.minimessage.tag.resolver.Placeholder;
import net.luckperms.api.LuckPerms;
import net.luckperms.api.LuckPermsProvider;
import net.luckperms.api.cacheddata.CachedMetaData;
import net.luckperms.api.model.user.User;
import org.bukkit.Bukkit;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.command.PluginCommand;
import org.bukkit.command.TabCompleter;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerCommandPreprocessEvent;
import org.bukkit.event.player.PlayerJoinEvent;
import org.bukkit.plugin.java.JavaPlugin;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.logging.Level;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class ChatFixer extends JavaPlugin implements Listener, TabCompleter {

    private static final Pattern UNRESOLVED = Pattern.compile("%[A-Za-z0-9_.:-]+%");
    private static final Pattern NEXO_PLACEHOLDER = Pattern.compile("%nexo_([A-Za-z0-9_.:-]+)%", Pattern.CASE_INSENSITIVE);
    private static final Pattern BUKKIT_HEX = Pattern.compile("&x((?:&[0-9a-fA-F]){6})", Pattern.CASE_INSENSITIVE);
    private static final Pattern AMP_HEX = Pattern.compile("&#([0-9a-fA-F]{6})");
    private static final Pattern LEGACY_CODE = Pattern.compile("(?i)&([0-9a-fk-or])");

    private final MiniMessage vanillaMiniMessage = MiniMessage.miniMessage();

    private String chatFormat;
    private String sayFormat;
    private boolean removeUnresolved;

    private Object nexoAdventure;
    private Method nexoPlayerMiniMessage;
    private Method nexoGetMiniMessage;
    private boolean nexoHooked;
    private SwearManager swearManager;

    @Override
    public void onEnable() {
        swearManager = new SwearManager(this);
        saveDefaultConfig();
        reloadConfig();
        loadConfigValues();
        hookNexo();
        Bukkit.getPluginManager().registerEvents(this, this);

        PluginCommand say = getCommand("say");
        if (say != null) {
            say.setExecutor(this);
        }
        PluginCommand admin = getCommand("chatfixer");
        if (admin != null) {
            admin.setExecutor(this);
            admin.setTabCompleter(this);
        }

        PluginCommand chatAlias = getCommand("c");
        if (chatAlias != null) {
            chatAlias.setExecutor(this);
        }

        getLogger().info("ChatFixer 1.1.3 enabled (czat unsigned pod non-premium + Nexo + filtr).");
        if (!getServer().getOnlineMode()) {
            getLogger().warning("Non-premium: w server.properties MUSI byc enforce-secure-profile=false");
            getLogger().warning("Jesli T nadal milczy, gracze uzywaja /c <wiadomosc>. Doloz tez FreedomChat.");
        }
    }

    @Override
    public void onDisable() {
        if (swearManager != null) {
            swearManager.save();
        }
    }

    private void loadConfigValues() {
        chatFormat = getConfig().getString(
                "chat-format",
                "<prefix><gray><player></gray> <dark_gray>»</dark_gray> <white><message>"
        );
        sayFormat = getConfig().getString("say-format", "<gray>[Server] <white><message>");
        removeUnresolved = getConfig().getBoolean("remove-unresolved-placeholders", true);
        if (!getServer().getOnlineMode()) {
            getLogger().info("Serwer non-premium (online-mode=false) — czat idzie jako systemowy, bez podpisu.");
        }
        hookNexo();
        if (swearManager != null) {
            swearManager.reload();
        }
    }

    private void hookNexo() {
        nexoHooked = false;
        nexoAdventure = null;
        nexoPlayerMiniMessage = null;
        nexoGetMiniMessage = null;
        if (!Bukkit.getPluginManager().isPluginEnabled("Nexo")) {
            getLogger().info("Nexo nie jest wlaczony — glyphy w prefixach moga nie dzialac.");
            return;
        }
        try {
            Class<?> utils = Class.forName("com.nexomc.nexo.utils.AdventureUtils");
            nexoAdventure = utils.getField("INSTANCE").get(null);
            try {
                nexoPlayerMiniMessage = utils.getMethod("MINI_MESSAGE_PLAYER", Player.class);
            } catch (NoSuchMethodException ignored) {
                // starsze Nexo
            }
            try {
                nexoGetMiniMessage = utils.getMethod("getMINI_MESSAGE");
            } catch (NoSuchMethodException ignored) {
                try {
                    nexoGetMiniMessage = utils.getMethod("getNEXO_SERIALIZER");
                } catch (NoSuchMethodException ignoredToo) {
                    // brak
                }
            }
            nexoHooked = nexoPlayerMiniMessage != null || nexoGetMiniMessage != null;
            if (nexoHooked) {
                getLogger().info("Podpieto MiniMessage z Nexo — prefixy <glyph:...> i %nexo_...% dzialaja.");
            } else {
                getLogger().warning("Nexo jest, ale nie znaleziono AdventureUtils MiniMessage.");
            }
        } catch (Exception exception) {
            getLogger().log(Level.WARNING, "Nie udalo sie podpiac Nexo. Prefixy-glyphy moga nie dzialac.", exception);
        }
    }

    @EventHandler(priority = EventPriority.LOWEST, ignoreCancelled = false)
    public void onChat(AsyncChatEvent event) {
        Player player = event.getPlayer();
        Component rawMessage = event.message() == null ? Component.empty() : event.message();
        String plain = plainText(rawMessage);
        getLogger().info("[Czat] " + player.getName() + ": " + plain);

        boolean hide = false;
        try {
            hide = swearManager != null && swearManager.handle(player, plain);
        } catch (Exception exception) {
            getLogger().log(Level.WARNING, "Filtr przeklenstw nie mogl sprawdzic wiadomosci.", exception);
        }

        event.setCancelled(true);
        if (hide) {
            return;
        }
        Component rendered = renderSafely(chatFormat, player, player.getName(), rawMessage);
        broadcastUnsigned(rendered);
    }

    @EventHandler(priority = EventPriority.MONITOR)
    public void onJoinHint(PlayerJoinEvent event) {
        if (getServer().getOnlineMode()) {
            return;
        }
        Player player = event.getPlayer();
        Bukkit.getScheduler().runTaskLater(this, () -> {
            if (player.isOnline()) {
                player.sendMessage(Component.text("Jesli zwykly czat nie dziala, napisz: /c twoja wiadomosc"));
            }
        }, 40L);
    }

    @EventHandler(priority = EventPriority.HIGHEST, ignoreCancelled = true)
    public void onSayPreprocess(PlayerCommandPreprocessEvent event) {
        String raw = event.getMessage();
        if (raw == null || !raw.startsWith("/")) {
            return;
        }
        String body = raw.substring(1);
        int sp = body.indexOf(' ');
        String label = sp < 0 ? body : body.substring(0, sp);
        String msg = sp < 0 ? "" : body.substring(sp + 1);
        Player player = event.getPlayer();
        boolean sayCommand = label.equalsIgnoreCase("say") || label.equalsIgnoreCase("minecraft:say");
        if (swearManager != null && (swearManager.isCommandFiltered(label) || sayCommand)) {
            if (swearManager.handle(player, msg)) {
                event.setCancelled(true);
                return;
            }
        }
        if (!sayCommand) {
            return;
        }
        if (!player.isOp() && !player.hasPermission("chatfixer.say")) {
            return;
        }
        event.setCancelled(true);
        if (msg.isBlank()) {
            player.sendMessage(Component.text("Uzycie: /say <wiadomosc>"));
            return;
        }
        Component out = renderSafely(sayFormat, player, "Server", Component.text(msg));
        Bukkit.getScheduler().runTask(this, () -> Bukkit.getServer().sendMessage(out));
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (command.getName().equalsIgnoreCase("chatfixer")) {
            if (!sender.isOp() && !sender.hasPermission("chatfixer.admin")) {
                sender.sendMessage(Component.text("Brak uprawnien."));
                return true;
            }
            if (args.length == 1 && args[0].equalsIgnoreCase("reload")) {
                reloadConfig();
                loadConfigValues();
                sender.sendMessage(Component.text("ChatFixer przeladowany."));
                return true;
            }
            if (args.length >= 2 && args[0].equalsIgnoreCase("unmute")) {
                Player target = Bukkit.getPlayerExact(args[1]);
                UUID uuid = target != null ? target.getUniqueId() : resolveOfflineUuid(args[1]);
                if (uuid == null) {
                    sender.sendMessage(Component.text("Nie znaleziono gracza."));
                    return true;
                }
                boolean ok = swearManager != null && swearManager.unmute(uuid);
                sender.sendMessage(Component.text(ok ? "Odciszono czat: " + args[1] : "Ten gracz nie jest wyciszony."));
                return true;
            }
            if (args.length >= 2 && args[0].equalsIgnoreCase("info")) {
                Player target = Bukkit.getPlayerExact(args[1]);
                UUID uuid = target != null ? target.getUniqueId() : resolveOfflineUuid(args[1]);
                if (uuid == null) {
                    sender.sendMessage(Component.text("Nie znaleziono gracza."));
                    return true;
                }
                sender.sendMessage(Component.text(swearManager == null ? "Filtr wylaczony." : swearManager.infoLine(uuid)));
                return true;
            }
            if (args.length >= 2 && args[0].equalsIgnoreCase("reset")) {
                Player target = Bukkit.getPlayerExact(args[1]);
                UUID uuid = target != null ? target.getUniqueId() : resolveOfflineUuid(args[1]);
                if (uuid == null) {
                    sender.sendMessage(Component.text("Nie znaleziono gracza."));
                    return true;
                }
                if (swearManager != null) {
                    swearManager.reset(uuid);
                }
                sender.sendMessage(Component.text("Zresetowano punkty i wpadki: " + args[1]));
                return true;
            }
            sender.sendMessage(Component.text("Uzycie: /chatfixer reload | unmute <gracz> | info <gracz> | reset <gracz>"));
            return true;
        }

        if (command.getName().equalsIgnoreCase("c") || command.getName().equalsIgnoreCase("chat")) {
            if (!(sender instanceof Player player)) {
                sender.sendMessage(Component.text("Ta komenda jest dla graczy. Napisz w konsoli /say"));
                return true;
            }
            if (args.length == 0) {
                player.sendMessage(Component.text("Uzycie: /c <wiadomosc>"));
                return true;
            }
            String joined = String.join(" ", args);
            try {
                if (swearManager != null && swearManager.handle(player, joined)) {
                    return true;
                }
            } catch (Exception exception) {
                getLogger().log(Level.WARNING, "Filtr przeklenstw nie mogl sprawdzic /c.", exception);
            }
            getLogger().info("[Czat] " + player.getName() + ": " + joined);
            Component rendered = renderSafely(chatFormat, player, player.getName(), Component.text(joined));
            broadcastUnsigned(rendered);
            return true;
        }

        if (!command.getName().equalsIgnoreCase("say")) {
            return false;
        }
        if (!sender.isOp() && !sender.hasPermission("chatfixer.say")) {
            sender.sendMessage(Component.text("Nie masz uprawnien do /say."));
            return true;
        }
        if (args.length == 0) {
            sender.sendMessage(Component.text("Uzycie: /say <wiadomosc>"));
            return true;
        }
        String joined = String.join(" ", args);
        Player player = sender instanceof Player p ? p : null;
        Component out = renderSafely(sayFormat, player, "Server", Component.text(joined));
        Bukkit.getServer().sendMessage(out);
        return true;
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (!command.getName().equalsIgnoreCase("chatfixer")) {
            return List.of();
        }
        if (!sender.isOp() && !sender.hasPermission("chatfixer.admin")) {
            return List.of();
        }
        if (args.length == 1) {
            return prefixMatch(args[0], List.of("reload", "unmute", "info", "reset"));
        }
        if (args.length == 2 && !args[0].equalsIgnoreCase("reload")) {
            List<String> names = new ArrayList<>();
            for (Player online : Bukkit.getOnlinePlayers()) {
                names.add(online.getName());
            }
            return prefixMatch(args[1], names);
        }
        return List.of();
    }

    private UUID resolveOfflineUuid(String name) {
        for (org.bukkit.OfflinePlayer offline : Bukkit.getOfflinePlayers()) {
            if (name.equalsIgnoreCase(offline.getName())) {
                return offline.getUniqueId();
            }
        }
        return null;
    }

    private static List<String> prefixMatch(String prefix, List<String> options) {
        String lower = prefix.toLowerCase(Locale.ROOT);
        List<String> out = new ArrayList<>();
        for (String option : options) {
            if (option.toLowerCase(Locale.ROOT).startsWith(lower)) {
                out.add(option);
            }
        }
        return out;
    }

    private void broadcastUnsigned(Component rendered) {
        Bukkit.getScheduler().runTask(this, () -> {
            Bukkit.getConsoleSender().sendMessage(rendered);
            for (Player online : Bukkit.getOnlinePlayers()) {
                online.sendMessage(rendered);
            }
        });
    }

    private static String plainText(Component component) {
        if (component == null) {
            return "";
        }
        try {
            return PlainTextComponentSerializer.plainText().serialize(component);
        } catch (Exception ignored) {
            return "";
        }
    }

    private Component renderSafely(String format, Player player, String playerName, Component message) {
        try {
            return render(format, player, playerName, message);
        } catch (Exception exception) {
            getLogger().log(
                    Level.WARNING,
                    "Nie udalo sie sformatowac czatu dla " + playerName + ". Wysylam zwykla wiadomosc.",
                    exception
            );
            return Component.text(playerName + ": ").append(message);
        }
    }

    private Component render(String format, Player player, String playerName, Component message) {
        RankBits rank = resolveRank(player);

        String expanded = format
                .replace("%luckperms_prefix%", "<prefix>")
                .replace("%luckperms_suffix%", "<suffix>")
                .replace("{prefix}", "<prefix>")
                .replace("{suffix}", "<suffix>");

        String prefix = applyPlaceholders(player, rank.prefix());
        String suffix = applyPlaceholders(player, rank.suffix());
        expanded = applyPlaceholders(player, expanded);

        prefix = nexoPlaceholdersToTags(prefix);
        suffix = nexoPlaceholdersToTags(suffix);
        expanded = nexoPlaceholdersToTags(expanded);

        if (removeUnresolved) {
            expanded = UNRESOLVED.matcher(expanded).replaceAll("");
            prefix = UNRESOLVED.matcher(prefix).replaceAll("");
            suffix = UNRESOLVED.matcher(suffix).replaceAll("");
        }

        expanded = legacyToMiniMessage(expanded);
        prefix = legacyToMiniMessage(prefix);
        suffix = legacyToMiniMessage(suffix);

        MiniMessage serializer = serializer(player);
        return serializer.deserialize(expanded,
                Placeholder.parsed("prefix", prefix),
                Placeholder.parsed("suffix", suffix),
                Placeholder.component("player", Component.text(playerName)),
                Placeholder.component("message", message)
        );
    }

    private String applyPlaceholders(Player player, String text) {
        if (text == null || text.isEmpty()) {
            return "";
        }
        if (player != null && Bukkit.getPluginManager().isPluginEnabled("PlaceholderAPI")) {
            try {
                return PlaceholderAPI.setPlaceholders(player, text);
            } catch (Exception exception) {
                getLogger().log(Level.WARNING, "PlaceholderAPI zglosil blad dla " + player.getName(), exception);
            }
        }
        return text;
    }

    private MiniMessage serializer(Player player) {
        if (nexoHooked) {
            try {
                if (nexoPlayerMiniMessage != null && player != null) {
                    Object mm = nexoPlayerMiniMessage.invoke(null, player);
                    if (mm instanceof MiniMessage miniMessage) {
                        return miniMessage;
                    }
                }
                if (nexoGetMiniMessage != null && nexoAdventure != null) {
                    Object mm = nexoGetMiniMessage.invoke(nexoAdventure);
                    if (mm instanceof MiniMessage miniMessage) {
                        return miniMessage;
                    }
                }
            } catch (Exception exception) {
                getLogger().log(Level.FINE, "Nexo MiniMessage niedostepne, uzywam standardowego.", exception);
            }
        }
        return vanillaMiniMessage;
    }

    static String nexoPlaceholdersToTags(String input) {
        if (input == null || input.isEmpty()) {
            return "";
        }
        Matcher matcher = NEXO_PLACEHOLDER.matcher(input);
        StringBuilder out = new StringBuilder();
        while (matcher.find()) {
            String id = matcher.group(1);
            String tag;
            if (id.toLowerCase().startsWith("shift_")) {
                tag = "<shift:" + id.substring("shift_".length()) + ">";
            } else if (id.equalsIgnoreCase("pack_hash")) {
                tag = "";
            } else {
                tag = "<glyph:" + id + ">";
            }
            matcher.appendReplacement(out, Matcher.quoteReplacement(tag));
        }
        matcher.appendTail(out);
        return out.toString();
    }

    private RankBits resolveRank(Player player) {
        if (player == null) {
            return RankBits.EMPTY;
        }
        String prefix = "";
        String suffix = "";
        if (Bukkit.getPluginManager().isPluginEnabled("LuckPerms")) {
            try {
                LuckPerms api = LuckPermsProvider.get();
                CachedMetaData meta = api.getPlayerAdapter(Player.class).getMetaData(player);
                prefix = padMeta(meta.getPrefix());
                suffix = padMeta(meta.getSuffix());
                if (isBlank(prefix) && isBlank(suffix)) {
                    User user = api.getUserManager().getUser(player.getUniqueId());
                    if (user != null) {
                        CachedMetaData cached = user.getCachedData().getMetaData();
                        prefix = padMeta(cached.getPrefix());
                        suffix = padMeta(cached.getSuffix());
                    }
                }
            } catch (Exception exception) {
                getLogger().log(Level.WARNING, "Nie udalo sie odczytac rangi LuckPerms dla " + player.getName(), exception);
            }
        }
        return new RankBits(nullToEmpty(prefix), nullToEmpty(suffix));
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    static String legacyToMiniMessage(String input) {
        if (input == null || input.isEmpty()) {
            return "";
        }
        String value = input.replace('\u00A7', '&');
        value = replaceHex(BUKKIT_HEX, value);
        value = AMP_HEX.matcher(value).replaceAll("<#$1>");

        Matcher matcher = LEGACY_CODE.matcher(value);
        StringBuilder out = new StringBuilder();
        while (matcher.find()) {
            matcher.appendReplacement(out, Matcher.quoteReplacement(legacyCharToTag(matcher.group(1).charAt(0))));
        }
        matcher.appendTail(out);
        return out.toString();
    }

    private static String padMeta(String value) {
        if (value == null || value.isBlank()) {
            return value;
        }
        return value.endsWith(" ") ? value : value + " ";
    }

    private static String replaceHex(Pattern pattern, String input) {
        Matcher matcher = pattern.matcher(input);
        StringBuilder out = new StringBuilder();
        while (matcher.find()) {
            String hex = matcher.group(1).replace("&", "").replace("\u00A7", "");
            matcher.appendReplacement(out, Matcher.quoteReplacement("<#" + hex + ">"));
        }
        matcher.appendTail(out);
        return out.toString();
    }

    private static String legacyCharToTag(char code) {
        return switch (Character.toLowerCase(code)) {
            case '0' -> "<black>";
            case '1' -> "<dark_blue>";
            case '2' -> "<dark_green>";
            case '3' -> "<dark_aqua>";
            case '4' -> "<dark_red>";
            case '5' -> "<dark_purple>";
            case '6' -> "<gold>";
            case '7' -> "<gray>";
            case '8' -> "<dark_gray>";
            case '9' -> "<blue>";
            case 'a' -> "<green>";
            case 'b' -> "<aqua>";
            case 'c' -> "<red>";
            case 'd' -> "<light_purple>";
            case 'e' -> "<yellow>";
            case 'f' -> "<white>";
            case 'k' -> "<obfuscated>";
            case 'l' -> "<bold>";
            case 'm' -> "<strikethrough>";
            case 'n' -> "<underlined>";
            case 'o' -> "<italic>";
            case 'r' -> "<reset>";
            default -> "";
        };
    }

    private record RankBits(String prefix, String suffix) {
        private static final RankBits EMPTY = new RankBits("", "");
    }
}

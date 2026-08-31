package pl.eternalforest.papiez.command;

import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabCompleter;
import org.bukkit.entity.Player;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.util.Text;
import pl.eternalforest.papiez.util.WarsawTime;
import pl.eternalforest.papiez.util.WeightedRoll;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Stream;

public final class PapiezCommand implements CommandExecutor, TabCompleter {
    private final PapiezPlugin plugin;

    public PapiezCommand(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (args.length == 0) {
            if (sender instanceof Player player && sender.hasPermission("papiez.admin")) {
                plugin.guis().openMain(player);
                return true;
            }
            return status(sender);
        }
        String sub = args[0].toLowerCase(Locale.ROOT);
        return switch (sub) {
            case "gui" -> gui(sender);
            case "start" -> start(sender);
            case "stop" -> stop(sender);
            case "setspawn" -> setLoc(sender, "spawn");
            case "setboatstart" -> setLoc(sender, "boat-start");
            case "setboatend" -> setLoc(sender, "boat-end");
            case "setkeylocation" -> setLoc(sender, "key");
            case "testkey" -> testKey(sender);
            case "reload" -> reload(sender);
            case "status" -> status(sender);
            case "givekey" -> give(sender, true);
            case "givechest" -> give(sender, false);
            case "help" -> help(sender);
            default -> {
                plugin.messages().send(sender, "usage");
                yield true;
            }
        };
    }

    private boolean gui(CommandSender sender) {
        if (!admin(sender)) {
            return true;
        }
        if (!(sender instanceof Player player)) {
            plugin.messages().send(sender, "players-only");
            return true;
        }
        plugin.guis().openMain(player);
        return true;
    }

    private boolean start(CommandSender sender) {
        if (!admin(sender)) {
            return true;
        }
        if (!plugin.getConfig().getBoolean("event.enabled", true) && sender instanceof Player) {
            plugin.messages().send(sender, "event-disabled");
        }
        if (!plugin.events().start(false)) {
            plugin.messages().send(sender, plugin.events().running() ? "already-running" : "missing-spawn");
        }
        return true;
    }

    private boolean stop(CommandSender sender) {
        if (!admin(sender)) {
            return true;
        }
        if (!plugin.events().running()) {
            plugin.messages().send(sender, "not-running");
            return true;
        }
        plugin.events().stop(false);
        plugin.messages().send(sender, "stopped");
        return true;
    }

    private boolean setLoc(CommandSender sender, String type) {
        if (!admin(sender)) {
            return true;
        }
        if (!(sender instanceof Player player)) {
            plugin.messages().send(sender, "players-only");
            return true;
        }
        switch (type) {
            case "spawn" -> {
                plugin.data().spawn(player.getLocation());
                plugin.messages().send(player, "spawn-set");
            }
            case "boat-start" -> {
                plugin.data().boatStart(player.getLocation());
                plugin.messages().send(player, "boat-start-set");
            }
            case "boat-end" -> {
                plugin.data().boatEnd(player.getLocation());
                plugin.messages().send(player, "boat-end-set");
            }
            case "key" -> {
                plugin.data().keyDrop(player.getLocation());
                plugin.messages().send(player, "key-location-set");
            }
            default -> {
            }
        }
        return true;
    }

    private boolean testKey(CommandSender sender) {
        if (!admin(sender)) {
            return true;
        }
        plugin.events().testKeyThrow();
        plugin.messages().send(sender, "test-key");
        return true;
    }

    private boolean reload(CommandSender sender) {
        if (!admin(sender)) {
            return true;
        }
        plugin.reloadAll();
        plugin.messages().send(sender, "reload");
        return true;
    }

    private boolean status(CommandSender sender) {
        Map<String, String> vars = Map.of(
                "phase", plugin.events().phase().name(),
                "thrown", String.valueOf(plugin.data().thrown()),
                "planned", String.valueOf(Math.max(0, plugin.data().planned())),
                "time", WarsawTime.nextStartLabel(plugin),
                "amount", String.valueOf(plugin.data().thrown()),
                "keys_word", WeightedRoll.keyWord(Math.max(1, plugin.data().thrown()))
        );
        if (plugin.events().running()) {
            plugin.messages().send(sender, "status-running", vars);
        } else if (plugin.data().completed() && WarsawTime.todayIso(plugin).equals(plugin.data().dailyDate())) {
            plugin.messages().send(sender, "status-done", vars);
        } else {
            plugin.messages().send(sender, "status-idle", vars);
        }
        return true;
    }

    private boolean give(CommandSender sender, boolean key) {
        if (!admin(sender)) {
            return true;
        }
        if (!(sender instanceof Player player)) {
            plugin.messages().send(sender, "players-only");
            return true;
        }
        player.getInventory().addItem(key ? plugin.items().key(1) : plugin.items().chest(1));
        plugin.messages().send(player, key ? "given-key" : "given-chest");
        return true;
    }

    private boolean help(CommandSender sender) {
        plugin.messages().send(sender, "help-header");
        sender.sendMessage(Text.parse("&e/papiez gui &7— menu administratora"));
        sender.sendMessage(Text.parse("&e/papiez start &7— uruchom event"));
        sender.sendMessage(Text.parse("&e/papiez stop &7— zatrzymaj event"));
        sender.sendMessage(Text.parse("&e/papiez setspawn &7— spawn Papieża"));
        sender.sendMessage(Text.parse("&e/papiez setboatstart &7— start barki"));
        sender.sendMessage(Text.parse("&e/papiez setboatend &7— koniec barki"));
        sender.sendMessage(Text.parse("&e/papiez setkeylocation &7— miejsce wyrzucania"));
        sender.sendMessage(Text.parse("&e/papiez testkey &7— test wyrzucenia klucza"));
        sender.sendMessage(Text.parse("&e/papiez reload &7— przeładuj config i pack"));
        sender.sendMessage(Text.parse("&e/papiez status &7— status i licznik kluczy"));
        return true;
    }

    private boolean admin(CommandSender sender) {
        if (sender.hasPermission("papiez.admin")) {
            return true;
        }
        plugin.messages().send(sender, "no-permission");
        return false;
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (args.length == 1) {
            String prefix = args[0].toLowerCase(Locale.ROOT);
            return Stream.of("gui", "start", "stop", "setspawn", "setboatstart", "setboatend",
                            "setkeylocation", "testkey", "reload", "status", "givekey", "givechest", "help")
                    .filter(option -> option.startsWith(prefix))
                    .toList();
        }
        return new ArrayList<>();
    }
}

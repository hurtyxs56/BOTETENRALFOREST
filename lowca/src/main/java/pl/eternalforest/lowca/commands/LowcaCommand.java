package pl.eternalforest.lowca.commands;

import org.bukkit.Bukkit;
import org.bukkit.OfflinePlayer;
import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabCompleter;
import org.bukkit.entity.Player;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.database.Database;
import pl.eternalforest.lowca.receipts.Receipt;
import pl.eternalforest.lowca.utils.Money;
import pl.eternalforest.lowca.utils.Perms;
import pl.eternalforest.lowca.utils.Text;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public final class LowcaCommand implements CommandExecutor, TabCompleter {
    private final LowcaPlugin plugin;

    public LowcaCommand(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (args.length == 0) {
            if (!(sender instanceof Player player)) {
                plugin.messages().send(sender, "players-only");
                return true;
            }
            if (!Perms.canUseMenu(player)) {
                plugin.messages().send(player, "menu-no-permission");
                return true;
            }
            plugin.guis().openHunter(player);
            return true;
        }
        String sub = args[0].toLowerCase(Locale.ROOT);
        return switch (sub) {
            case "help" -> help(sender);
            case "reload" -> reload(sender);
            case "setnpc" -> setNpc(sender, args);
            case "stats" -> stats(sender, args);
            case "receipt", "paragon" -> receipt(sender, args);
            case "givebounty" -> giveBounty(sender, args);
            case "removebounty" -> removeBounty(sender, args);
            case "clearbounty" -> clearBounty(sender, args);
            case "kits", "zestawy" -> kits(sender);
            default -> {
                plugin.messages().send(sender, "admin-usage");
                yield true;
            }
        };
    }

    private boolean help(CommandSender sender) {
        plugin.messages().send(sender, "help-header");
        sender.sendMessage(Text.parse("&e/lowca &7— Menu Łowcy"));
        sender.sendMessage(Text.parse("&e/duel <gracz> &7— wyzwij na pojedynek"));
        sender.sendMessage(Text.parse("&e/bounty <gracz> <kwota> &7— wystaw nagrodę"));
        if (Perms.has(sender, Perms.ADMIN)) {
            sender.sendMessage(Text.parse("&e/lowca reload &7— przeładuj konfigurację"));
            sender.sendMessage(Text.parse("&e/lowca setnpc &7— przypisz NPC ZNPCs"));
            sender.sendMessage(Text.parse("&e/lowca stats [gracz] &7— statystyki"));
            sender.sendMessage(Text.parse("&e/lowca receipt <numer> &7— podgląd paragonu"));
            sender.sendMessage(Text.parse("&e/lowca givebounty <gracz> <kwota>"));
            sender.sendMessage(Text.parse("&e/lowca removebounty <gracz>"));
            sender.sendMessage(Text.parse("&e/lowca clearbounty <gracz>"));
            sender.sendMessage(Text.parse("&e/lowca kits &7— edycja zestawów do walki"));
        } else if (sender instanceof Player) {
            sender.sendMessage(Text.parse("&e/lowca stats &7— Twoje statystyki"));
        }
        return true;
    }

    private boolean reload(CommandSender sender) {
        if (!Perms.has(sender, Perms.ADMIN)) {
            plugin.messages().send(sender, "no-permission");
            return true;
        }
        plugin.reloadLowca();
        plugin.messages().send(sender, "reload");
        return true;
    }

    private boolean setNpc(CommandSender sender, String[] args) {
        if (!Perms.canSetNpc(sender)) {
            plugin.messages().send(sender, "no-permission");
            return true;
        }
        if (!plugin.npcs().available() && (args.length < 2 || args[1].equalsIgnoreCase("add"))) {
            plugin.messages().send(sender, "npc-unavailable");
            return true;
        }
        if (args.length == 1) {
            if (!(sender instanceof Player player)) {
                plugin.messages().send(sender, "players-only");
                return true;
            }
            if (!plugin.getConfig().getBoolean("npc.enabled", true)
                    || !plugin.getConfig().getBoolean("npc.integration.znpcs", true)) {
                plugin.messages().send(player, "npc-disabled");
                return true;
            }
            plugin.znpcs().beginAssignment(player);
            return true;
        }
        String action = args[1].toLowerCase(Locale.ROOT);
        return switch (action) {
            case "list" -> {
                var ids = plugin.znpcs().hunterIds();
                plugin.messages().send(sender, "npc-list-header", Map.of("count", String.valueOf(ids.size())));
                if (ids.isEmpty()) {
                    plugin.messages().send(sender, "npc-list-empty");
                } else {
                    sender.sendMessage(Text.parse("&7" + String.join("&8, &7", ids)));
                }
                yield true;
            }
            case "remove" -> {
                if (args.length < 3) {
                    plugin.messages().send(sender, "admin-usage");
                    yield true;
                }
                if (plugin.znpcs().remove(args[2])) {
                    plugin.messages().send(sender, "npc-removed", Map.of("id", args[2]));
                } else {
                    plugin.messages().send(sender, "npc-remove-missing", Map.of("id", args[2]));
                }
                yield true;
            }
            case "clear" -> {
                plugin.znpcs().clear();
                plugin.messages().send(sender, "npc-cleared");
                yield true;
            }
            default -> {
                plugin.messages().send(sender, "admin-usage");
                yield true;
            }
        };
    }

    private boolean stats(CommandSender sender, String[] args) {
        OfflinePlayer target;
        if (args.length >= 2) {
            if (!Perms.has(sender, Perms.ADMIN) && (!(sender instanceof Player player) || !player.getName().equalsIgnoreCase(args[1]))) {
                plugin.messages().send(sender, "no-permission");
                return true;
            }
            target = findOffline(args[1]);
        } else if (sender instanceof Player player) {
            target = player;
        } else {
            plugin.messages().send(sender, "console-player-required");
            return true;
        }
        if (target == null || target.getUniqueId() == null) {
            plugin.messages().send(sender, "unknown-player", Map.of("player", args.length >= 2 ? args[1] : "?"));
            return true;
        }
        String name = target.getName() == null ? args[1] : target.getName();
        Database.PlayerStats stats = plugin.database().loadStats(target.getUniqueId(), name);
        plugin.messages().send(sender, "stats-header", Map.of("player", name));
        sendStat(sender, "Wygrane duele", String.valueOf(stats.duelsWon()));
        sendStat(sender, "Przegrane duele", String.valueOf(stats.duelsLost()));
        sendStat(sender, "Wystawione bounty", String.valueOf(stats.bountiesPlaced()));
        sendStat(sender, "Zdobyte bounty", String.valueOf(stats.bountiesClaimed()));
        sendStat(sender, "Zabójstwa", String.valueOf(stats.kills()));
        sendStat(sender, "Wydane pieniądze", plugin.money(stats.moneySpent()));
        sendStat(sender, "Zdobyte pieniądze", plugin.money(stats.moneyEarned()));
        sendStat(sender, "Pula bounty na graczu", plugin.money(plugin.bounties().activeTotal(target.getUniqueId())));
        return true;
    }

    private void sendStat(CommandSender sender, String label, String value) {
        sender.sendMessage(plugin.messages().componentNoPrefix("stats-line", Map.of("label", label, "value", value)));
    }

    private boolean receipt(CommandSender sender, String[] args) {
        if (!Perms.has(sender, Perms.ADMIN)) {
            plugin.messages().send(sender, "no-permission");
            return true;
        }
        if (args.length < 2) {
            plugin.messages().send(sender, "admin-usage");
            return true;
        }
        long number;
        try {
            number = Long.parseLong(args[1].replace("#", ""));
        } catch (NumberFormatException exception) {
            plugin.messages().send(sender, "receipt-not-found", Map.of("number", args[1]));
            return true;
        }
        plugin.receipts().find(number).ifPresentOrElse(receipt -> showReceipt(sender, receipt), () ->
                plugin.messages().send(sender, "receipt-not-found", Map.of("number", String.valueOf(number))));
        return true;
    }

    private void showReceipt(CommandSender sender, Receipt receipt) {
        plugin.messages().send(sender, "receipt-header", Map.of("number", receipt.formattedNumber()));
        sender.sendMessage(Text.parse("&7Klient: &f" + receipt.playerName()));
        sender.sendMessage(Text.parse("&7UUID: &f" + receipt.playerId()));
        sender.sendMessage(Text.parse("&7Data: &f" + receipt.date() + " &7" + receipt.time()));
        sender.sendMessage(Text.parse("&7Usługa: &f" + receipt.service() + " &7× &f" + receipt.quantity()));
        sender.sendMessage(Text.parse("&7Suma: &f" + plugin.money(receipt.total())));
        sender.sendMessage(Text.parse("&7Metoda: &f" + receipt.paymentMethod()));
    }

    private boolean giveBounty(CommandSender sender, String[] args) {
        if (!Perms.has(sender, Perms.ADMIN)) {
            plugin.messages().send(sender, "no-permission");
            return true;
        }
        if (args.length < 3) {
            plugin.messages().send(sender, "admin-usage");
            return true;
        }
        OfflinePlayer target = findOffline(args[1]);
        if (target == null) {
            plugin.messages().send(sender, "unknown-player", Map.of("player", args[1]));
            return true;
        }
        double amount;
        try {
            amount = Money.parse(args[2]);
        } catch (NumberFormatException exception) {
            plugin.messages().send(sender, "invalid-amount");
            return true;
        }
        if (sender instanceof Player player) {
            if (plugin.bounties().place(player, target, amount, true)) {
                plugin.messages().send(sender, "bounty-given", Map.of(
                        "player", nameOf(target, args[1]),
                        "amount", plugin.money(amount)
                ));
            }
            return true;
        }
        if (plugin.bounties().placeConsole(sender, target, amount)) {
            plugin.messages().send(sender, "bounty-given", Map.of(
                    "player", nameOf(target, args[1]),
                    "amount", plugin.money(amount)
            ));
        }
        return true;
    }

    private boolean removeBounty(CommandSender sender, String[] args) {
        if (!Perms.has(sender, Perms.ADMIN)) {
            plugin.messages().send(sender, "no-permission");
            return true;
        }
        if (args.length < 2) {
            plugin.messages().send(sender, "admin-usage");
            return true;
        }
        OfflinePlayer target = findOffline(args[1]);
        if (target == null) {
            plugin.messages().send(sender, "unknown-player", Map.of("player", args[1]));
            return true;
        }
        int removed = plugin.bounties().removeOldest(target.getUniqueId(), true);
        if (removed == 0) {
            plugin.messages().send(sender, "bounty-none", Map.of("player", nameOf(target, args[1])));
        } else {
            plugin.messages().send(sender, "bounty-removed", Map.of("player", nameOf(target, args[1])));
        }
        return true;
    }

    private boolean clearBounty(CommandSender sender, String[] args) {
        if (!Perms.has(sender, Perms.ADMIN)) {
            plugin.messages().send(sender, "no-permission");
            return true;
        }
        if (args.length < 2) {
            plugin.messages().send(sender, "admin-usage");
            return true;
        }
        OfflinePlayer target = findOffline(args[1]);
        if (target == null) {
            plugin.messages().send(sender, "unknown-player", Map.of("player", args[1]));
            return true;
        }
        int removed = plugin.bounties().clear(target.getUniqueId(), true);
        if (removed == 0) {
            plugin.messages().send(sender, "bounty-none", Map.of("player", nameOf(target, args[1])));
        } else {
            plugin.messages().send(sender, "bounty-cleared", Map.of("player", nameOf(target, args[1])));
        }
        return true;
    }

    private boolean kits(CommandSender sender) {
        if (!(sender instanceof Player player)) {
            plugin.messages().send(sender, "players-only");
            return true;
        }
        plugin.guis().openKits(player);
        return true;
    }

    private OfflinePlayer findOffline(String name) {
        Player online = Bukkit.getPlayerExact(name);
        if (online != null) {
            return online;
        }
        for (OfflinePlayer player : Bukkit.getOfflinePlayers()) {
            if (player.getName() != null && player.getName().equalsIgnoreCase(name)) {
                return player;
            }
        }
        return Bukkit.getOfflinePlayer(name);
    }

    private String nameOf(OfflinePlayer player, String fallback) {
        return player.getName() == null ? fallback : player.getName();
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (args.length == 1) {
            List<String> options = new ArrayList<>(List.of("help", "stats", "kits"));
            if (Perms.has(sender, Perms.ADMIN)) {
                options.addAll(List.of("reload", "setnpc", "receipt", "givebounty", "removebounty", "clearbounty", "kits"));
            } else if (Perms.canSetNpc(sender)) {
                options.add("setnpc");
            }
            return prefix(options, args[0]);
        }
        if (args.length == 2 && List.of("stats", "givebounty", "removebounty", "clearbounty").contains(args[0].toLowerCase(Locale.ROOT))) {
            return prefix(onlineNames(), args[1]);
        }
        if (args.length == 2 && args[0].equalsIgnoreCase("setnpc")) {
            return prefix(List.of("list", "remove", "clear"), args[1]);
        }
        if (args.length == 3 && args[0].equalsIgnoreCase("setnpc") && args[1].equalsIgnoreCase("remove")) {
            return prefix(new ArrayList<>(plugin.znpcs().hunterIds()), args[2]);
        }
        return List.of();
    }

    private List<String> onlineNames() {
        return Bukkit.getOnlinePlayers().stream().map(Player::getName).toList();
    }

    private List<String> prefix(List<String> options, String token) {
        String lower = token.toLowerCase(Locale.ROOT);
        return options.stream().filter(option -> option.toLowerCase(Locale.ROOT).startsWith(lower)).toList();
    }
}

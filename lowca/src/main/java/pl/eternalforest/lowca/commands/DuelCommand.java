package pl.eternalforest.lowca.commands;

import org.bukkit.Bukkit;
import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabCompleter;
import org.bukkit.entity.Player;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.utils.Perms;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Stream;

public final class DuelCommand implements CommandExecutor, TabCompleter {
    private final LowcaPlugin plugin;

    public DuelCommand(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!(sender instanceof Player player)) {
            plugin.messages().send(sender, "players-only");
            return true;
        }
        if (!Perms.has(player, Perms.DUEL)) {
            plugin.messages().send(player, "no-permission");
            return true;
        }
        if (args.length == 0) {
            plugin.guis().openDuelPlayers(player, 0);
            return true;
        }
        String sub = args[0].toLowerCase(Locale.ROOT);
        if (sub.equals("accept") || sub.equals("deny") || sub.equals("cancel")) {
            return handleControl(player, sub, args);
        }
        Player target = Bukkit.getPlayerExact(args[0]);
        if (target == null) {
            plugin.messages().send(player, "unknown-player", Map.of("player", args[0]));
            return true;
        }
        int cooldown = plugin.getConfig().getInt("duel.invite-cooldown-seconds", 8);
        if (!plugin.cooldowns().ready(player.getUniqueId(), "duel", cooldown)) {
            plugin.messages().send(player, "cooldown", Map.of("seconds",
                    String.valueOf(plugin.cooldowns().remainingSeconds(player.getUniqueId(), "duel"))));
            return true;
        }
        plugin.guis().openDuelStake(player, target.getUniqueId());
        return true;
    }

    private boolean handleControl(Player player, String sub, String[] args) {
        if (sub.equals("cancel")) {
            plugin.duels().cancel(player);
            return true;
        }
        if (args.length < 2) {
            plugin.messages().send(player, "duel-usage");
            return true;
        }
        Player other = Bukkit.getPlayerExact(args[1]);
        if (other == null) {
            plugin.messages().send(player, "unknown-player", Map.of("player", args[1]));
            return true;
        }
        if (sub.equals("accept")) {
            plugin.duels().accept(player, other);
        } else {
            plugin.duels().deny(player, other);
        }
        return true;
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (args.length == 1) {
            return Stream.concat(Stream.of("accept", "deny", "cancel"), online(sender))
                    .filter(name -> name.toLowerCase(Locale.ROOT).startsWith(args[0].toLowerCase(Locale.ROOT)))
                    .toList();
        }
        if (args.length == 2 && (args[0].equalsIgnoreCase("accept") || args[0].equalsIgnoreCase("deny"))) {
            return online(sender)
                    .filter(name -> name.toLowerCase(Locale.ROOT).startsWith(args[1].toLowerCase(Locale.ROOT)))
                    .toList();
        }
        return List.of();
    }

    private Stream<String> online(CommandSender sender) {
        return Bukkit.getOnlinePlayers().stream()
                .filter(player -> !(sender instanceof Player self) || !self.getUniqueId().equals(player.getUniqueId()))
                .map(Player::getName);
    }
}

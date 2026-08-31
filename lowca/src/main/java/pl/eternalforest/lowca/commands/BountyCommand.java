package pl.eternalforest.lowca.commands;

import org.bukkit.Bukkit;
import org.bukkit.OfflinePlayer;
import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabCompleter;
import org.bukkit.entity.Player;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.utils.Money;
import pl.eternalforest.lowca.utils.Perms;

import java.util.List;
import java.util.Locale;
import java.util.Map;

public final class BountyCommand implements CommandExecutor, TabCompleter {
    private final LowcaPlugin plugin;

    public BountyCommand(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!(sender instanceof Player player)) {
            plugin.messages().send(sender, "players-only");
            return true;
        }
        if (!Perms.has(player, Perms.BOUNTY)) {
            plugin.messages().send(player, "no-permission");
            return true;
        }
        if (args.length == 0) {
            plugin.guis().openBountyPlayers(player, 0);
            return true;
        }
        if (args.length < 2) {
            plugin.messages().send(player, "bounty-usage");
            return true;
        }
        OfflinePlayer target = Bukkit.getPlayerExact(args[0]);
        if (target == null) {
            target = Bukkit.getOfflinePlayer(args[0]);
        }
        if (target.getName() == null && !target.hasPlayedBefore()) {
            plugin.messages().send(player, "unknown-player", Map.of("player", args[0]));
            return true;
        }
        double amount;
        try {
            amount = Money.parse(args[1]);
        } catch (NumberFormatException exception) {
            plugin.messages().send(player, "invalid-amount");
            return true;
        }
        int cooldown = plugin.getConfig().getInt("bounty.cooldown-seconds", 5);
        if (!plugin.cooldowns().ready(player.getUniqueId(), "bounty", cooldown)) {
            plugin.messages().send(player, "cooldown", Map.of("seconds",
                    String.valueOf(plugin.cooldowns().remainingSeconds(player.getUniqueId(), "bounty"))));
            return true;
        }
        plugin.bounties().place(player, target, amount, false);
        return true;
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (args.length == 1) {
            String token = args[0].toLowerCase(Locale.ROOT);
            return Bukkit.getOnlinePlayers().stream()
                    .map(Player::getName)
                    .filter(name -> name.toLowerCase(Locale.ROOT).startsWith(token))
                    .toList();
        }
        return List.of();
    }
}

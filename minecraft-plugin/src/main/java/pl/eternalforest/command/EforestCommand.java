package pl.eternalforest.command;

import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabCompleter;
import pl.eternalforest.EternalForestPlugin;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Stream;

public final class EforestCommand implements CommandExecutor, TabCompleter {

    private final EternalForestPlugin plugin;

    public EforestCommand(EternalForestPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!sender.hasPermission("eternalforest.admin")) {
            sender.sendMessage(plugin.message("no-permission"));
            return true;
        }
        if (args.length == 0) {
            sender.sendMessage(plugin.message("eforest-usage"));
            return true;
        }
        String sub = args[0].toLowerCase(Locale.ROOT);
        switch (sub) {
            case "reload" -> {
                plugin.reloadBridge();
                sender.sendMessage(plugin.message("reloaded"));
            }
            case "status" -> sendStatus(sender);
            default -> sender.sendMessage(plugin.message("eforest-usage"));
        }
        return true;
    }

    private void sendStatus(CommandSender sender) {
        boolean open = plugin.getBridge().isOpen();
        sender.sendMessage(plugin.message(open ? "status-online" : "status-offline"));
        sender.sendMessage(plugin.parseComponent("&7URL: &f" + plugin.getBridge().endpoint()));
        sender.sendMessage(plugin.parseComponent("&7Ostatni blad: &f" + plugin.getBridge().lastError()));
        sender.sendMessage(plugin.parseComponent("&7TPS: &f" + plugin.currentTps() + " &7MSPT: &f" + plugin.currentMspt()));
        sender.sendMessage(plugin.parseComponent("&7CPU: &f" + plugin.currentCpu() + "%"));
        int online = plugin.getServer().getOnlinePlayers().size();
        int max = plugin.getConfig().getInt("server.max-players", plugin.getServer().getMaxPlayers());
        sender.sendMessage(plugin.message("players-header", Map.of(
                "count", String.valueOf(online),
                "max", String.valueOf(max)
        )));
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String label, String[] args) {
        if (!sender.hasPermission("eternalforest.admin")) {
            return List.of();
        }
        if (args.length == 1) {
            String prefix = args[0].toLowerCase(Locale.ROOT);
            return Stream.of("reload", "status").filter(option -> option.startsWith(prefix)).toList();
        }
        return List.of();
    }
}

package pl.eternalforest.command;

import com.google.gson.JsonObject;
import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabCompleter;
import org.bukkit.entity.Player;
import pl.eternalforest.EternalForestPlugin;

import java.util.List;

public final class LinkCommand implements CommandExecutor, TabCompleter {

    private final EternalForestPlugin plugin;

    public LinkCommand(EternalForestPlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!(sender instanceof Player player)) {
            sender.sendMessage(plugin.parseComponent("&cTej komendy moze uzyc tylko gracz."));
            return true;
        }
        if (!plugin.getBridge().isOpen()) {
            player.sendMessage(plugin.message("link-offline"));
            return true;
        }
        JsonObject payload = new JsonObject();
        payload.addProperty("uuid", player.getUniqueId().toString());
        payload.addProperty("nick", player.getName());
        if (args.length < 1 || args[0].isBlank()) {
            plugin.getBridge().send("issueMcCode", payload);
            player.sendMessage(plugin.message("link-wait-code"));
            return true;
        }
        payload.addProperty("code", args[0].trim());
        plugin.getBridge().send("link", payload);
        player.sendMessage(plugin.message("link-sent"));
        return true;
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String label, String[] args) {
        return List.of();
    }
}

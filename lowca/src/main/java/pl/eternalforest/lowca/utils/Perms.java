package pl.eternalforest.lowca.utils;

import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;

public final class Perms {
    public static final String USE = "lowca.use";
    public static final String DUEL = "lowca.duel";
    public static final String BOUNTY = "lowca.bounty";
    public static final String NPC = "lowca.npc";
    public static final String ADMIN = "lowca.admin";

    private Perms() {
    }

    public static boolean has(CommandSender sender, String permission) {
        return sender.hasPermission(ADMIN) || sender.hasPermission(permission);
    }

    public static boolean canUseMenu(Player player) {
        return has(player, USE);
    }

    public static boolean canSetNpc(CommandSender sender) {
        return sender.hasPermission(ADMIN) || sender.hasPermission(NPC);
    }
}

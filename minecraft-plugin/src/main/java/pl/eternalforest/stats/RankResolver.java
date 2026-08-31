package pl.eternalforest.stats;

import org.bukkit.entity.Player;
import pl.eternalforest.EternalForestPlugin;

public final class RankResolver {

    private static final String[][] PERMISSION_RANKS = {
            {"eternalforest.rank.owner", "OWNER"},
            {"eternalforest.rank.wlasciciel", "OWNER"},
            {"eternalforest.rank.admin", "ADMIN"},
            {"eternalforest.rank.technik", "TECHNIK"},
            {"eternalforest.rank.moderator", "MOD"},
            {"eternalforest.rank.mod", "MOD"},
            {"eternalforest.rank.helper", "HELPER"},
            {"eternalforest.rank.mvp", "MVP"},
            {"eternalforest.rank.vip", "VIP"},
            {"eternalforest.rank.gracz", "GRACZ"}
    };

    private final EternalForestPlugin plugin;
    private boolean luckPerms;
    private boolean vaultChat;

    public RankResolver(EternalForestPlugin plugin) {
        this.plugin = plugin;
        refresh();
    }

    public void refresh() {
        luckPerms = plugin.getServer().getPluginManager().isPluginEnabled("LuckPerms");
        vaultChat = plugin.getServer().getPluginManager().getPlugin("Vault") != null;
    }

    public String resolve(Player player) {
        if (luckPerms) {
            String fromLuck = resolveLuckPerms(player);
            if (fromLuck != null && !fromLuck.isBlank()) {
                return fromLuck;
            }
        }
        for (String[] pair : PERMISSION_RANKS) {
            if (player.hasPermission(pair[0])) {
                return pair[1];
            }
        }
        if (vaultChat) {
            String fromVault = resolveVault(player);
            if (fromVault != null && !fromVault.isBlank()) {
                return fromVault;
            }
        }
        return "GRACZ";
    }

    private String resolveLuckPerms(Player player) {
        try {
            Class<?> ranks = Class.forName("pl.eternalforest.stats.LuckPermsRanks");
            Object value = ranks.getMethod("resolve", Player.class).invoke(null, player);
            return value instanceof String text && !text.isBlank() ? text : null;
        } catch (ReflectiveOperationException ignored) {
            return null;
        }
    }

    private String resolveVault(Player player) {
        try {
            Class<?> chatClass = Class.forName("net.milkbowl.vault.chat.Chat");
            var registration = plugin.getServer().getServicesManager().getRegistration(chatClass);
            if (registration == null) {
                return null;
            }
            Object chat = registration.getProvider();
            Object group;
            try {
                group = chatClass.getMethod("getPrimaryGroup", Player.class).invoke(chat, player);
            } catch (NoSuchMethodException missing) {
                group = chatClass.getMethod("getPrimaryGroup", String.class, org.bukkit.OfflinePlayer.class)
                        .invoke(chat, player.getWorld().getName(), player);
            }
            if (!(group instanceof String text) || text.isBlank() || text.equalsIgnoreCase("default")) {
                return null;
            }
            return text.trim().toUpperCase();
        } catch (ReflectiveOperationException ignored) {
            return null;
        }
    }
}

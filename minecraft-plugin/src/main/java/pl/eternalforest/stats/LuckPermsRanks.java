package pl.eternalforest.stats;

import net.luckperms.api.LuckPerms;
import net.luckperms.api.LuckPermsProvider;
import net.luckperms.api.cacheddata.CachedMetaData;
import net.luckperms.api.model.user.User;
import org.bukkit.entity.Player;

import java.util.Locale;

public final class LuckPermsRanks {

    private LuckPermsRanks() {
    }

    public static String resolve(Player player) {
        LuckPerms api = LuckPermsProvider.get();
        User user = api.getUserManager().getUser(player.getUniqueId());
        if (user == null) {
            return null;
        }
        CachedMetaData meta = user.getCachedData().getMetaData();
        String prefix = meta.getPrefix();
        if (prefix != null && !prefix.isBlank()) {
            String stripped = prefix
                    .replaceAll("(?i)[&§][0-9A-FK-ORX]", "")
                    .replaceAll("<[^>]+>", "")
                    .replaceAll("[\\[\\]()]", "")
                    .trim();
            if (!stripped.isEmpty()) {
                return stripped.toUpperCase(Locale.ROOT);
            }
        }
        String group = user.getPrimaryGroup();
        if (group == null || group.isBlank() || group.equalsIgnoreCase("default")) {
            return null;
        }
        return group.toUpperCase(Locale.ROOT);
    }
}

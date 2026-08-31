package pl.eternalforest.lowca.duel;

import pl.eternalforest.lowca.LowcaPlugin;

public enum DuelKit {
    DIAMOND,
    NETHERITE;

    public static DuelKit from(String raw) {
        if (raw != null && raw.equalsIgnoreCase("NETHERITE")) {
            return NETHERITE;
        }
        return DIAMOND;
    }

    public double extraCost(LowcaPlugin plugin) {
        return plugin.kits().get(this).extra();
    }

    public String displayName(LowcaPlugin plugin) {
        return plugin.kits().get(this).name();
    }
}

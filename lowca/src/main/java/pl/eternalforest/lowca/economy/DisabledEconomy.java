package pl.eternalforest.lowca.economy;

import org.bukkit.OfflinePlayer;

public final class DisabledEconomy implements EconomyService {
    @Override
    public boolean isEnabled() {
        return false;
    }

    @Override
    public double balance(OfflinePlayer player) {
        return 0.0;
    }

    @Override
    public boolean has(OfflinePlayer player, double amount) {
        return false;
    }

    @Override
    public boolean withdraw(OfflinePlayer player, double amount, String reason) {
        return false;
    }

    @Override
    public boolean deposit(OfflinePlayer player, double amount, String reason) {
        return false;
    }
}

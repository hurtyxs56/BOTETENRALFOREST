package pl.eternalforest.lowca.economy;

import org.bukkit.OfflinePlayer;

public interface EconomyService {
    boolean isEnabled();

    double balance(OfflinePlayer player);

    boolean has(OfflinePlayer player, double amount);

    boolean withdraw(OfflinePlayer player, double amount, String reason);

    boolean deposit(OfflinePlayer player, double amount, String reason);
}

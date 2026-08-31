package pl.eternalforest.lowca.economy;

import net.milkbowl.vault.economy.Economy;
import net.milkbowl.vault.economy.EconomyResponse;
import org.bukkit.OfflinePlayer;
import org.bukkit.plugin.RegisteredServiceProvider;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.utils.Money;

import java.util.UUID;
import java.util.logging.Level;

public final class VaultEconomy implements EconomyService {
    private final LowcaPlugin plugin;
    private final Economy economy;

    public VaultEconomy(LowcaPlugin plugin) {
        this.plugin = plugin;
        RegisteredServiceProvider<Economy> registration = plugin.getServer().getServicesManager().getRegistration(Economy.class);
        this.economy = registration == null ? null : registration.getProvider();
        if (this.economy == null) {
            plugin.getLogger().warning("Vault jest zainstalowane, ale brak dostawcy ekonomii.");
        }
    }

    @Override
    public boolean isEnabled() {
        return economy != null;
    }

    @Override
    public double balance(OfflinePlayer player) {
        if (economy == null || player == null) {
            return 0.0;
        }
        return Money.round(economy.getBalance(player));
    }

    @Override
    public boolean has(OfflinePlayer player, double amount) {
        if (economy == null || player == null || !Money.isValid(amount)) {
            return false;
        }
        return economy.has(player, Money.round(amount));
    }

    @Override
    public synchronized boolean withdraw(OfflinePlayer player, double amount, String reason) {
        if (economy == null || player == null || !Money.isValid(amount)) {
            return false;
        }
        double rounded = Money.round(amount);
        EconomyResponse response = economy.withdrawPlayer(player, rounded);
        if (response == null || !response.transactionSuccess()) {
            return false;
        }
        log(player, "withdraw", rounded, reason);
        return true;
    }

    @Override
    public synchronized boolean deposit(OfflinePlayer player, double amount, String reason) {
        if (economy == null || player == null || !Money.isValid(amount)) {
            return false;
        }
        double rounded = Money.round(amount);
        EconomyResponse response = economy.depositPlayer(player, rounded);
        if (response == null || !response.transactionSuccess()) {
            plugin.getLogger().log(Level.SEVERE, "Nie udalo sie wplacic {0} graczowi {1} ({2})",
                    new Object[]{rounded, player.getName(), reason});
            return false;
        }
        log(player, "deposit", rounded, reason);
        return true;
    }

    private void log(OfflinePlayer player, String type, double amount, String reason) {
        UUID uuid = player.getUniqueId();
        String name = player.getName() == null ? uuid.toString() : player.getName();
        try {
            plugin.database().logTransaction(uuid, name, type, amount, reason);
            if ("withdraw".equals(type)) {
                plugin.database().addStats(uuid, name, 0, 0, 0, 0, 0, 0, amount, 0);
            } else {
                plugin.database().addStats(uuid, name, 0, 0, 0, 0, 0, 0, 0, amount);
            }
        } catch (RuntimeException exception) {
            plugin.getLogger().log(Level.WARNING, "Nie udalo sie zapisac transakcji w bazie.", exception);
        }
    }
}

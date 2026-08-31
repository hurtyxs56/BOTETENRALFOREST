package pl.eternalforest.lowca.receipts;

import org.bukkit.OfflinePlayer;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.utils.Money;

import java.sql.ResultSet;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;
import java.util.logging.Level;

public final class ReceiptService {
    private final LowcaPlugin plugin;
    private final AtomicLong nextNumber = new AtomicLong(1);

    public ReceiptService(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    public void load() {
        Long current = plugin.database().query(
                "SELECT MAX(receipt_number) AS n FROM receipts",
                null,
                result -> result.next() ? result.getLong("n") : 0L
        );
        nextNumber.set(current == null ? 1L : current + 1L);
    }

    public Receipt issue(OfflinePlayer player, String serviceKey, int quantity, double unitPrice) {
        if (player == null || quantity <= 0 || !Money.isValid(unitPrice)) {
            return null;
        }
        long number = nextNumber.getAndIncrement();
        double total = Money.round(unitPrice * quantity);
        String service = plugin.getConfig().getString("receipt." + serviceKey, serviceKey);
        String method = plugin.getConfig().getString("receipt.payment-method", "Saldo gracza");
        String name = player.getName() == null ? player.getUniqueId().toString() : player.getName();
        long now = System.currentTimeMillis();
        try {
            plugin.database().update("""
                    INSERT INTO receipts (receipt_number, player_uuid, player_name, service, quantity, unit_price, total, payment_method, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, statement -> {
                statement.setLong(1, number);
                statement.setString(2, player.getUniqueId().toString());
                statement.setString(3, name);
                statement.setString(4, service);
                statement.setInt(5, quantity);
                statement.setDouble(6, Money.round(unitPrice));
                statement.setDouble(7, total);
                statement.setString(8, method);
                statement.setLong(9, now);
            });
        } catch (RuntimeException exception) {
            plugin.getLogger().log(Level.SEVERE, "Nie udalo sie zapisac paragonu #" + number, exception);
            return null;
        }
        Receipt receipt = new Receipt(number, player.getUniqueId(), name, service, quantity, Money.round(unitPrice), total, method, now);
        plugin.discord().sendReceipt(receipt);
        return receipt;
    }

    public Optional<Receipt> find(long number) {
        return Optional.ofNullable(plugin.database().query(
                "SELECT * FROM receipts WHERE receipt_number = ?",
                statement -> statement.setLong(1, number),
                result -> result.next() ? map(result) : null
        ));
    }

    private static Receipt map(ResultSet result) {
        try {
            return new Receipt(
                    result.getLong("receipt_number"),
                    UUID.fromString(result.getString("player_uuid")),
                    result.getString("player_name"),
                    result.getString("service"),
                    result.getInt("quantity"),
                    result.getDouble("unit_price"),
                    result.getDouble("total"),
                    result.getString("payment_method"),
                    result.getLong("created_at")
            );
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }
}

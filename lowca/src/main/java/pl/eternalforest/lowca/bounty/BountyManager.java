package pl.eternalforest.lowca.bounty;

import org.bukkit.Bukkit;
import org.bukkit.OfflinePlayer;
import org.bukkit.entity.Player;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.utils.Money;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.logging.Level;

public final class BountyManager {
    private final LowcaPlugin plugin;
    private final Object lock = new Object();

    public BountyManager(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    public boolean place(Player placer, OfflinePlayer target, double amount, boolean admin) {
        synchronized (lock) {
            if (target == null || target.getUniqueId() == null) {
                return false;
            }
            if (!admin && placer.getUniqueId().equals(target.getUniqueId())
                    && !plugin.getConfig().getBoolean("bounty.allow-self", false)) {
                plugin.messages().send(placer, "bounty-self");
                return false;
            }
            double rounded = Money.round(amount);
            double min = plugin.getConfig().getDouble("bounty.min-amount", 1000);
            double max = plugin.getConfig().getDouble("bounty.max-amount", 10_000_000);
            if (!Money.isValid(rounded)) {
                plugin.messages().send(placer, "invalid-amount");
                return false;
            }
            if (rounded < min) {
                plugin.messages().send(placer, "amount-min", Map.of("amount", plugin.money(min)));
                return false;
            }
            if (rounded > max) {
                plugin.messages().send(placer, "amount-max", Map.of("amount", plugin.money(max)));
                return false;
            }
            if (!admin) {
                if (!plugin.economy().isEnabled()) {
                    plugin.messages().send(placer, "economy-disabled");
                    return false;
                }
                if (!plugin.economy().has(placer, rounded)) {
                    plugin.messages().send(placer, "not-enough-money", Map.of("amount", plugin.money(rounded)));
                    return false;
                }
                if (!plugin.economy().withdraw(placer, rounded, "bounty-place")) {
                    plugin.messages().send(placer, "not-enough-money", Map.of("amount", plugin.money(rounded)));
                    return false;
                }
            }
            return insert(placer.getUniqueId(), placer.getName(), target, rounded, admin, placer);
        }
    }

    public boolean placeConsole(org.bukkit.command.CommandSender sender, OfflinePlayer target, double amount) {
        synchronized (lock) {
            if (target == null || target.getUniqueId() == null) {
                return false;
            }
            double rounded = Money.round(amount);
            if (!Money.isValid(rounded)) {
                plugin.messages().send(sender, "invalid-amount");
                return false;
            }
            return insert(new UUID(0, 0), sender.getName(), target, rounded, true, sender);
        }
    }

    private boolean insert(UUID placerId, String placerName, OfflinePlayer target, double rounded, boolean admin, org.bukkit.command.CommandSender notify) {
        String targetName = target.getName() == null ? target.getUniqueId().toString() : target.getName();
        long now = System.currentTimeMillis();
        int expireHours = plugin.getConfig().getInt("bounty.expire-hours", 0);
        Long expires = expireHours > 0 ? now + expireHours * 3_600_000L : null;
        try {
            plugin.database().insert("""
                    INSERT INTO bounty (target_uuid, target_name, placer_uuid, placer_name, amount, created_at, expires_at, active)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
                    """, statement -> {
                statement.setString(1, target.getUniqueId().toString());
                statement.setString(2, targetName);
                statement.setString(3, placerId.toString());
                statement.setString(4, placerName);
                statement.setDouble(5, rounded);
                statement.setLong(6, now);
                if (expires == null) {
                    statement.setObject(7, null);
                } else {
                    statement.setLong(7, expires);
                }
            });
        } catch (RuntimeException exception) {
            if (!admin && notify instanceof Player player) {
                plugin.economy().deposit(player, rounded, "bounty-place-rollback");
            }
            plugin.getLogger().log(Level.SEVERE, "Nie udalo sie zapisac bounty.", exception);
            return false;
        }
        plugin.database().addStats(placerId, placerName, 0, 0, 1, 0, 0, 0, 0, 0);
        if (!admin && notify instanceof Player player) {
            plugin.receipts().issue(player, "service-bounty-place", 1, rounded);
        }
        plugin.messages().send(notify, "bounty-placed", Map.of(
                "player", targetName,
                "amount", plugin.money(rounded)
        ));
        Player onlineTarget = target.getPlayer();
        if (onlineTarget != null) {
            plugin.messages().send(onlineTarget, "bounty-placed-target", Map.of(
                    "amount", plugin.money(rounded),
                    "placer", placerName
            ));
        }
        if (notify instanceof Player player) {
            SoundsSafe.success(plugin, player);
        }
        return true;
    }

    public double activeTotal(UUID target) {
        Double total = plugin.database().query(
                "SELECT COALESCE(SUM(amount), 0) AS total FROM bounty WHERE target_uuid = ? AND active = 1",
                statement -> statement.setString(1, target.toString()),
                result -> result.next() ? result.getDouble("total") : 0.0
        );
        return total == null ? 0.0 : total;
    }

    public int activeCount(UUID target) {
        Integer count = plugin.database().query(
                "SELECT COUNT(*) AS c FROM bounty WHERE target_uuid = ? AND active = 1",
                statement -> statement.setString(1, target.toString()),
                result -> result.next() ? result.getInt("c") : 0
        );
        return count == null ? 0 : count;
    }

    public List<BountyEntry> active(UUID target) {
        return plugin.database().query(
                "SELECT * FROM bounty WHERE target_uuid = ? AND active = 1 ORDER BY created_at ASC",
                statement -> statement.setString(1, target.toString()),
                this::mapAll
        );
    }

    public ClaimResult claim(Player killer, Player victim) {
        synchronized (lock) {
            if (killer == null || victim == null || killer.getUniqueId().equals(victim.getUniqueId())) {
                return ClaimResult.empty();
            }
            List<BountyEntry> entries = active(victim.getUniqueId());
            if (entries.isEmpty()) {
                return ClaimResult.empty();
            }
            boolean canClaimOwn = plugin.getConfig().getBoolean("bounty.killer-can-claim-own", false);
            boolean stack = plugin.getConfig().getBoolean("bounty.stack-rewards", true);
            List<BountyEntry> payable = new ArrayList<>();
            for (BountyEntry entry : entries) {
                if (!canClaimOwn && entry.placerId().equals(killer.getUniqueId())) {
                    continue;
                }
                payable.add(entry);
                if (!stack) {
                    break;
                }
            }
            if (payable.isEmpty()) {
                if (!entries.isEmpty() && !canClaimOwn) {
                    plugin.messages().send(killer, "bounty-own-denied");
                }
                return ClaimResult.empty();
            }
            double total = 0.0;
            long now = System.currentTimeMillis();
            for (BountyEntry entry : payable) {
                int updated = plugin.database().update(
                        "UPDATE bounty SET active = 0 WHERE id = ? AND active = 1",
                        statement -> statement.setLong(1, entry.id())
                );
                if (updated != 1) {
                    continue;
                }
                plugin.database().update("""
                        INSERT INTO bounty_history (bounty_id, target_uuid, target_name, placer_uuid, placer_name, killer_uuid, killer_name, amount, claimed_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """, statement -> {
                    statement.setLong(1, entry.id());
                    statement.setString(2, victim.getUniqueId().toString());
                    statement.setString(3, victim.getName());
                    statement.setString(4, entry.placerId().toString());
                    statement.setString(5, entry.placerName());
                    statement.setString(6, killer.getUniqueId().toString());
                    statement.setString(7, killer.getName());
                    statement.setDouble(8, entry.amount());
                    statement.setLong(9, now);
                });
                total += entry.amount();
            }
            total = Money.round(total);
            if (!Money.isValid(total)) {
                return ClaimResult.empty();
            }
            if (!plugin.economy().deposit(killer, total, "bounty-claim")) {
                plugin.getLogger().severe("Nie udalo sie wyplacic bounty " + total + " dla " + killer.getName()
                        + " — wpisy zostaly zamkniete, wymagana reczna wyplata.");
            } else {
                plugin.receipts().issue(killer, "service-bounty-claim", 1, total);
            }
            plugin.database().addStats(killer.getUniqueId(), killer.getName(), 0, 0, 0, 1, 0, 0, 0, 0);
            return new ClaimResult(total, payable.size());
        }
    }

    public int clear(UUID target, boolean refund) {
        synchronized (lock) {
            List<BountyEntry> entries = active(target);
            for (BountyEntry entry : entries) {
                plugin.database().update(
                        "UPDATE bounty SET active = 0 WHERE id = ? AND active = 1",
                        statement -> statement.setLong(1, entry.id())
                );
                if (refund) {
                    OfflinePlayer placer = Bukkit.getOfflinePlayer(entry.placerId());
                    plugin.economy().deposit(placer, entry.amount(), "bounty-clear-refund");
                }
            }
            return entries.size();
        }
    }

    public int removeOldest(UUID target, boolean refund) {
        synchronized (lock) {
            List<BountyEntry> entries = active(target);
            if (entries.isEmpty()) {
                return 0;
            }
            BountyEntry entry = entries.getFirst();
            plugin.database().update(
                    "UPDATE bounty SET active = 0 WHERE id = ? AND active = 1",
                    statement -> statement.setLong(1, entry.id())
            );
            if (refund) {
                plugin.economy().deposit(Bukkit.getOfflinePlayer(entry.placerId()), entry.amount(), "bounty-remove-refund");
            }
            return 1;
        }
    }

    public void expireDue() {
        synchronized (lock) {
            long now = System.currentTimeMillis();
            List<BountyEntry> expired = plugin.database().query(
                    "SELECT * FROM bounty WHERE active = 1 AND expires_at IS NOT NULL AND expires_at <= ?",
                    statement -> statement.setLong(1, now),
                    this::mapAll
            );
            boolean refund = plugin.getConfig().getBoolean("bounty.refund-on-expire", true);
            for (BountyEntry entry : expired) {
                int updated = plugin.database().update(
                        "UPDATE bounty SET active = 0 WHERE id = ? AND active = 1",
                        statement -> statement.setLong(1, entry.id())
                );
                if (updated != 1) {
                    continue;
                }
                if (refund) {
                    OfflinePlayer placer = Bukkit.getOfflinePlayer(entry.placerId());
                    if (plugin.economy().deposit(placer, entry.amount(), "bounty-expire-refund")) {
                        Player online = placer.getPlayer();
                        if (online != null) {
                            plugin.messages().send(online, "bounty-expired-refund", Map.of(
                                    "player", entry.targetName(),
                                    "amount", plugin.money(entry.amount())
                            ));
                        }
                    }
                }
            }
        }
    }

    private List<BountyEntry> mapAll(ResultSet result) throws SQLException {
        List<BountyEntry> list = new ArrayList<>();
        while (result.next()) {
            list.add(BountyEntry.from(result));
        }
        return list;
    }

    public record BountyEntry(long id, UUID targetId, String targetName, UUID placerId, String placerName, double amount) {
        static BountyEntry from(ResultSet result) throws SQLException {
            return new BountyEntry(
                    result.getLong("id"),
                    UUID.fromString(result.getString("target_uuid")),
                    result.getString("target_name"),
                    UUID.fromString(result.getString("placer_uuid")),
                    result.getString("placer_name"),
                    result.getDouble("amount")
            );
        }
    }

    public record ClaimResult(double amount, int count) {
        static ClaimResult empty() {
            return new ClaimResult(0, 0);
        }

        public boolean paid() {
            return count > 0 && amount > 0;
        }
    }

    private static final class SoundsSafe {
        static void success(LowcaPlugin plugin, Player player) {
            pl.eternalforest.lowca.utils.Sounds.play(plugin, player, "success");
        }
    }
}

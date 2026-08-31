package pl.eternalforest.lowca.database;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import pl.eternalforest.lowca.LowcaPlugin;

import java.io.File;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.logging.Level;

public final class Database implements AutoCloseable {
    private final LowcaPlugin plugin;
    private final boolean mysql;
    private HikariDataSource dataSource;

    public Database(LowcaPlugin plugin) {
        this.plugin = plugin;
        this.mysql = "mysql".equalsIgnoreCase(plugin.getConfig().getString("database.type", "sqlite"));
    }

    public void open() {
        HikariConfig config = new HikariConfig();
        config.setPoolName("LowcaPool");
        config.setMaximumPoolSize(mysql ? Math.max(2, plugin.getConfig().getInt("database.mysql.pool-size", 8)) : 1);
        config.setMinimumIdle(1);
        config.setConnectionTimeout(10_000);
        config.setInitializationFailTimeout(15_000);
        if (mysql) {
            String host = plugin.getConfig().getString("database.mysql.host", "127.0.0.1");
            int port = plugin.getConfig().getInt("database.mysql.port", 3306);
            String db = plugin.getConfig().getString("database.mysql.database", "lowca");
            config.setJdbcUrl("jdbc:mysql://" + host + ":" + port + "/" + db
                    + "?useUnicode=true&characterEncoding=utf8&useSSL=false&allowPublicKeyRetrieval=true");
            config.setUsername(plugin.getConfig().getString("database.mysql.username", "lowca"));
            config.setPassword(plugin.getConfig().getString("database.mysql.password", ""));
            config.setDriverClassName("com.mysql.cj.jdbc.Driver");
        } else {
            File file = new File(plugin.getDataFolder(), plugin.getConfig().getString("database.sqlite-file", "lowca.db"));
            if (file.getParentFile() != null) {
                file.getParentFile().mkdirs();
            }
            config.setJdbcUrl("jdbc:sqlite:" + file.getAbsolutePath());
            config.setDriverClassName("org.sqlite.JDBC");
            config.setConnectionTestQuery("SELECT 1");
            config.addDataSourceProperty("journal_mode", "WAL");
            config.addDataSourceProperty("synchronous", "NORMAL");
        }
        dataSource = new HikariDataSource(config);
        migrate();
    }

    private void migrate() {
        String idCol = mysql ? "BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY" : "INTEGER PRIMARY KEY AUTOINCREMENT";
        String amount = mysql ? "DECIMAL(16,2)" : "REAL";
        try (Connection connection = connection(); Statement statement = connection.createStatement()) {
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS bounty (
                        id %s,
                        target_uuid TEXT NOT NULL,
                        target_name TEXT NOT NULL,
                        placer_uuid TEXT NOT NULL,
                        placer_name TEXT NOT NULL,
                        amount %s NOT NULL,
                        created_at BIGINT NOT NULL,
                        expires_at BIGINT,
                        active INTEGER NOT NULL DEFAULT 1
                    )
                    """.formatted(idCol, amount));
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS bounty_history (
                        id %s,
                        bounty_id BIGINT,
                        target_uuid TEXT,
                        target_name TEXT,
                        placer_uuid TEXT,
                        placer_name TEXT,
                        killer_uuid TEXT,
                        killer_name TEXT,
                        amount %s,
                        claimed_at BIGINT
                    )
                    """.formatted(idCol, amount));
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS duels (
                        id %s,
                        player1_uuid TEXT,
                        player1_name TEXT,
                        player2_uuid TEXT,
                        player2_name TEXT,
                        stake %s,
                        winner_uuid TEXT,
                        winner_name TEXT,
                        started_at BIGINT,
                        ended_at BIGINT,
                        status TEXT
                    )
                    """.formatted(idCol, amount));
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS duel_escrow (
                        id %s,
                        duel_id BIGINT NOT NULL,
                        player_uuid TEXT NOT NULL,
                        amount %s NOT NULL,
                        released INTEGER NOT NULL DEFAULT 0
                    )
                    """.formatted(idCol, amount));
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS kill_bails (
                        id %s,
                        player_uuid TEXT NOT NULL UNIQUE,
                        player_name TEXT NOT NULL,
                        unpaid INTEGER NOT NULL DEFAULT 0,
                        paid_total INTEGER NOT NULL DEFAULT 0
                    )
                    """.formatted(idCol));
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS kill_events (
                        id %s,
                        killer_uuid TEXT,
                        killer_name TEXT,
                        victim_uuid TEXT,
                        victim_name TEXT,
                        paid INTEGER NOT NULL DEFAULT 0,
                        created_at BIGINT
                    )
                    """.formatted(idCol));
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS receipts (
                        id %s,
                        receipt_number BIGINT NOT NULL UNIQUE,
                        player_uuid TEXT,
                        player_name TEXT,
                        service TEXT,
                        quantity INTEGER,
                        unit_price %s,
                        total %s,
                        payment_method TEXT,
                        created_at BIGINT
                    )
                    """.formatted(idCol, amount, amount));
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS transactions (
                        id %s,
                        player_uuid TEXT,
                        player_name TEXT,
                        type TEXT,
                        amount %s,
                        reason TEXT,
                        created_at BIGINT
                    )
                    """.formatted(idCol, amount));
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS player_stats (
                        player_uuid TEXT PRIMARY KEY,
                        player_name TEXT,
                        duels_won INTEGER NOT NULL DEFAULT 0,
                        duels_lost INTEGER NOT NULL DEFAULT 0,
                        bounties_placed INTEGER NOT NULL DEFAULT 0,
                        bounties_claimed INTEGER NOT NULL DEFAULT 0,
                        kills INTEGER NOT NULL DEFAULT 0,
                        kills_paid INTEGER NOT NULL DEFAULT 0,
                        money_spent %s NOT NULL DEFAULT 0,
                        money_earned %s NOT NULL DEFAULT 0
                    )
                    """.formatted(amount, amount));
            statement.executeUpdate("""
                    CREATE TABLE IF NOT EXISTS meta (
                        key TEXT PRIMARY KEY,
                        value TEXT
                    )
                    """);
            try {
                statement.executeUpdate("CREATE INDEX IF NOT EXISTS idx_bounty_target ON bounty(target_uuid, active)");
            } catch (SQLException ignored) {
                // MySQL starszych wersji
            }
        } catch (SQLException exception) {
            plugin.getLogger().log(Level.SEVERE, "Nie udalo sie utworzyc schematu bazy danych.", exception);
            throw new IllegalStateException("Lowca database migration failed", exception);
        }
    }

    public Connection connection() throws SQLException {
        return dataSource.getConnection();
    }

    public <T> T query(String sql, SqlConsumer binder, SqlFunction<T> mapper) {
        try (Connection connection = connection(); PreparedStatement statement = connection.prepareStatement(sql)) {
            if (binder != null) {
                binder.accept(statement);
            }
            try (ResultSet result = statement.executeQuery()) {
                return mapper.apply(result);
            }
        } catch (SQLException exception) {
            plugin.getLogger().log(Level.SEVERE, "Blad zapytania SQL: " + sql, exception);
            throw new IllegalStateException(exception);
        }
    }

    public int update(String sql, SqlConsumer binder) {
        try (Connection connection = connection(); PreparedStatement statement = connection.prepareStatement(sql)) {
            if (binder != null) {
                binder.accept(statement);
            }
            return statement.executeUpdate();
        } catch (SQLException exception) {
            plugin.getLogger().log(Level.SEVERE, "Blad aktualizacji SQL: " + sql, exception);
            throw new IllegalStateException(exception);
        }
    }

    public long insert(String sql, SqlConsumer binder) {
        try (Connection connection = connection();
             PreparedStatement statement = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            if (binder != null) {
                binder.accept(statement);
            }
            statement.executeUpdate();
            try (ResultSet keys = statement.getGeneratedKeys()) {
                if (keys.next()) {
                    return keys.getLong(1);
                }
            }
            return 0L;
        } catch (SQLException exception) {
            plugin.getLogger().log(Level.SEVERE, "Blad insert SQL: " + sql, exception);
            throw new IllegalStateException(exception);
        }
    }

    public PlayerStats loadStats(UUID uuid, String name) {
        PlayerStats stats = query(
                "SELECT * FROM player_stats WHERE player_uuid = ?",
                statement -> statement.setString(1, uuid.toString()),
                result -> result.next() ? PlayerStats.from(result) : null
        );
        if (stats == null) {
            update("""
                    INSERT INTO player_stats (player_uuid, player_name) VALUES (?, ?)
                    """, statement -> {
                statement.setString(1, uuid.toString());
                statement.setString(2, name);
            });
            return new PlayerStats(uuid, name, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        if (name != null && !name.equals(stats.name())) {
            update("UPDATE player_stats SET player_name = ? WHERE player_uuid = ?", statement -> {
                statement.setString(1, name);
                statement.setString(2, uuid.toString());
            });
            return stats.withName(name);
        }
        return stats;
    }

    public void addStats(UUID uuid, String name, int duelsWon, int duelsLost, int bountiesPlaced, int bountiesClaimed,
                         int kills, int killsPaid, double spent, double earned) {
        loadStats(uuid, name);
        update("""
                UPDATE player_stats SET
                    duels_won = duels_won + ?,
                    duels_lost = duels_lost + ?,
                    bounties_placed = bounties_placed + ?,
                    bounties_claimed = bounties_claimed + ?,
                    kills = kills + ?,
                    kills_paid = kills_paid + ?,
                    money_spent = money_spent + ?,
                    money_earned = money_earned + ?,
                    player_name = ?
                WHERE player_uuid = ?
                """, statement -> {
            statement.setInt(1, duelsWon);
            statement.setInt(2, duelsLost);
            statement.setInt(3, bountiesPlaced);
            statement.setInt(4, bountiesClaimed);
            statement.setInt(5, kills);
            statement.setInt(6, killsPaid);
            statement.setDouble(7, spent);
            statement.setDouble(8, earned);
            statement.setString(9, name);
            statement.setString(10, uuid.toString());
        });
    }

    public void logTransaction(UUID uuid, String name, String type, double amount, String reason) {
        update("""
                INSERT INTO transactions (player_uuid, player_name, type, amount, reason, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """, statement -> {
            statement.setString(1, uuid.toString());
            statement.setString(2, name);
            statement.setString(3, type);
            statement.setDouble(4, amount);
            statement.setString(5, reason);
            statement.setLong(6, System.currentTimeMillis());
        });
    }

    public List<PendingEscrow> pendingEscrow() {
        return query("SELECT * FROM duel_escrow WHERE released = 0", null, result -> {
            List<PendingEscrow> list = new ArrayList<>();
            while (result.next()) {
                list.add(new PendingEscrow(
                        result.getLong("id"),
                        result.getLong("duel_id"),
                        UUID.fromString(result.getString("player_uuid")),
                        result.getDouble("amount")
                ));
            }
            return list;
        });
    }

    public void markEscrowReleased(long id) {
        update("UPDATE duel_escrow SET released = 1 WHERE id = ?", statement -> statement.setLong(1, id));
    }

    @Override
    public void close() {
        if (dataSource != null && !dataSource.isClosed()) {
            dataSource.close();
        }
    }

    public boolean isMysql() {
        return mysql;
    }

    @FunctionalInterface
    public interface SqlConsumer {
        void accept(PreparedStatement statement) throws SQLException;
    }

    @FunctionalInterface
    public interface SqlFunction<T> {
        T apply(ResultSet result) throws SQLException;
    }

    public record PendingEscrow(long id, long duelId, UUID playerId, double amount) {
    }

    public record PlayerStats(
            UUID uuid,
            String name,
            int duelsWon,
            int duelsLost,
            int bountiesPlaced,
            int bountiesClaimed,
            int kills,
            int killsPaid,
            double moneySpent,
            double moneyEarned
    ) {
        static PlayerStats from(ResultSet result) throws SQLException {
            String uuid = result.getString("player_uuid");
            return new PlayerStats(
                    UUID.fromString(uuid),
                    result.getString("player_name"),
                    result.getInt("duels_won"),
                    result.getInt("duels_lost"),
                    result.getInt("bounties_placed"),
                    result.getInt("bounties_claimed"),
                    result.getInt("kills"),
                    result.getInt("kills_paid"),
                    result.getDouble("money_spent"),
                    result.getDouble("money_earned")
            );
        }

        PlayerStats withName(String name) {
            return new PlayerStats(uuid, name, duelsWon, duelsLost, bountiesPlaced, bountiesClaimed,
                    kills, killsPaid, moneySpent, moneyEarned);
        }

        public String formatLine(LowcaPlugin plugin, String label, String value) {
            return plugin.messages().raw("stats-line")
                    .replace("{label}", label)
                    .replace("{value}", value);
        }
    }
}

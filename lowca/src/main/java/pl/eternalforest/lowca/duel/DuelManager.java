package pl.eternalforest.lowca.duel;

import org.bukkit.Bukkit;
import org.bukkit.GameMode;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.attribute.Attribute;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.entity.Player;
import org.bukkit.potion.PotionEffect;
import org.bukkit.scheduler.BukkitTask;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.utils.Money;
import pl.eternalforest.lowca.utils.Sounds;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.logging.Level;

public final class DuelManager {
    private final LowcaPlugin plugin;
    private final Map<UUID, DuelInvite> outgoing = new ConcurrentHashMap<>();
    private final Map<UUID, DuelInvite> incoming = new ConcurrentHashMap<>();
    private final Map<UUID, DuelSession> sessions = new ConcurrentHashMap<>();
    private final Map<UUID, Long> ignoreLeaveUntil = new ConcurrentHashMap<>();
    private final Object lock = new Object();

    public DuelManager(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    public boolean isBusy(UUID playerId) {
        return outgoing.containsKey(playerId) || incoming.containsKey(playerId) || sessions.containsKey(playerId);
    }

    public boolean isDueling(UUID playerId) {
        DuelSession session = sessions.get(playerId);
        return session != null && !session.ended();
    }

    public DuelSession sessionOf(UUID playerId) {
        return sessions.get(playerId);
    }

    public DuelInvite inviteOf(UUID playerId) {
        DuelInvite outgoingInvite = outgoing.get(playerId);
        return outgoingInvite != null ? outgoingInvite : incoming.get(playerId);
    }

    public boolean invite(Player from, Player to, double stake, DuelKit kit) {
        synchronized (lock) {
            if (from.getUniqueId().equals(to.getUniqueId())) {
                plugin.messages().send(from, "duel-self");
                return false;
            }
            if (!to.isOnline()) {
                plugin.messages().send(from, "duel-offline", Map.of("player", to.getName()));
                return false;
            }
            DuelKit chosen = kit == null ? DuelKit.DIAMOND : kit;
            double rounded = Money.round(stake);
            double extra = Money.round(chosen.extraCost(plugin));
            double cost = Money.round(rounded + extra);
            double min = plugin.getConfig().getDouble("duel.min-stake", 100);
            double max = plugin.getConfig().getDouble("duel.max-stake", 1_000_000);
            if (!Money.isValid(rounded)) {
                plugin.messages().send(from, "invalid-amount");
                return false;
            }
            if (rounded < min) {
                plugin.messages().send(from, "amount-min", Map.of("amount", plugin.money(min)));
                return false;
            }
            if (rounded > max) {
                plugin.messages().send(from, "amount-max", Map.of("amount", plugin.money(max)));
                return false;
            }
            if (isBusy(from.getUniqueId())) {
                plugin.messages().send(from, "duel-busy-self");
                return false;
            }
            if (isBusy(to.getUniqueId())) {
                plugin.messages().send(from, "duel-busy-other", Map.of("player", to.getName()));
                return false;
            }
            if (!plugin.economy().isEnabled()) {
                plugin.messages().send(from, "economy-disabled");
                return false;
            }
            if (!plugin.economy().has(from, cost)) {
                plugin.messages().send(from, "not-enough-money", Map.of("amount", plugin.money(cost)));
                return false;
            }
            if (!plugin.economy().has(to, cost)) {
                plugin.messages().send(from, "duel-opponent-poor", Map.of(
                        "player", to.getName(),
                        "amount", plugin.money(cost)
                ));
                return false;
            }
            if (!plugin.economy().withdraw(from, cost, "duel-escrow")) {
                plugin.messages().send(from, "not-enough-money", Map.of("amount", plugin.money(cost)));
                return false;
            }
            int timeout = Math.max(5, plugin.getConfig().getInt("duel.accept-timeout-seconds", 30));
            DuelInvite invite = new DuelInvite(from.getUniqueId(), from.getName(), to.getUniqueId(), to.getName(),
                    rounded, cost, chosen, System.currentTimeMillis() + timeout * 1000L);
            invite.setFromReturn(from.getLocation().clone());
            invite.setToReturn(to.getLocation().clone());
            invite.setFromCharged(true);
            long duelId;
            try {
                duelId = plugin.database().insert("""
                        INSERT INTO duels (player1_uuid, player1_name, player2_uuid, player2_name, stake, started_at, status)
                        VALUES (?, ?, ?, ?, ?, ?, 'pending')
                        """, statement -> {
                    statement.setString(1, from.getUniqueId().toString());
                    statement.setString(2, from.getName());
                    statement.setString(3, to.getUniqueId().toString());
                    statement.setString(4, to.getName());
                    statement.setDouble(5, cost);
                    statement.setLong(6, System.currentTimeMillis());
                });
                addEscrow(duelId, from.getUniqueId(), cost);
            } catch (RuntimeException exception) {
                plugin.economy().deposit(from, cost, "duel-escrow-rollback");
                plugin.getLogger().log(Level.SEVERE, "Nie udalo sie zapisac pending duel.", exception);
                return false;
            }
            invite.setDuelId(duelId);
            outgoing.put(from.getUniqueId(), invite);
            incoming.put(to.getUniqueId(), invite);
            teleportToLobby(from, to);
            plugin.messages().send(from, "duel-invite-sent", Map.of(
                    "player", to.getName(),
                    "amount", plugin.money(cost),
                    "kit", chosen.displayName(plugin)
            ));
            plugin.messages().send(to, "duel-invite-received", Map.of(
                    "player", from.getName(),
                    "amount", plugin.money(cost),
                    "kit", chosen.displayName(plugin)
            ));
            to.sendMessage(inviteActions(from.getName()));
            plugin.messages().send(from, "duel-lobby-tp");
            plugin.messages().send(to, "duel-lobby-tp");
            Bukkit.getScheduler().runTaskLater(plugin, () -> expire(invite), timeout * 20L);
            return true;
        }
    }

    private net.kyori.adventure.text.Component inviteActions(String fromName) {
        return plugin.messages().componentNoPrefix("duel-invite-actions", Map.of())
                .replaceText(builder -> builder.matchLiteral("[✔ AKCEPTUJ]")
                        .replacement(net.kyori.adventure.text.Component.text("✔ AKCEPTUJ")
                                .color(net.kyori.adventure.text.format.NamedTextColor.GREEN)
                                .clickEvent(net.kyori.adventure.text.event.ClickEvent.runCommand("/duel accept " + fromName))
                                .hoverEvent(net.kyori.adventure.text.event.HoverEvent.showText(
                                        net.kyori.adventure.text.Component.text("/duel accept " + fromName)))));
    }

    public boolean accept(Player target, Player from) {
        synchronized (lock) {
            DuelInvite invite = incoming.get(target.getUniqueId());
            if (invite == null || !invite.from().equals(from.getUniqueId())) {
                plugin.messages().send(target, "duel-no-invite", Map.of("player", from.getName()));
                return false;
            }
            if (invite.expired()) {
                abortInvite(invite, "duel-expired", true);
                return false;
            }
            if (!from.isOnline()) {
                abortInvite(invite, "duel-offline", true);
                return false;
            }
            if (!plugin.economy().has(target, invite.costPerPlayer())) {
                plugin.messages().send(target, "not-enough-money", Map.of("amount", plugin.money(invite.costPerPlayer())));
                Sounds.play(plugin, target, "error");
                abortInvite(invite, "duel-unconfirmed-refund", true);
                return false;
            }
            if (!plugin.economy().withdraw(target, invite.costPerPlayer(), "duel-escrow")) {
                plugin.messages().send(target, "not-enough-money", Map.of("amount", plugin.money(invite.costPerPlayer())));
                abortInvite(invite, "duel-unconfirmed-refund", true);
                return false;
            }
            invite.setToCharged(true);
            try {
                addEscrow(invite.duelId(), target.getUniqueId(), invite.costPerPlayer());
            } catch (RuntimeException exception) {
                plugin.economy().deposit(target, invite.costPerPlayer(), "duel-escrow-rollback");
                abortInvite(invite, "duel-unconfirmed-refund", true);
                plugin.getLogger().log(Level.SEVERE, "Nie udalo sie zapisac escrow przeciwnika.", exception);
                return false;
            }
            clearInvite(invite);
            DuelSession session = new DuelSession(invite.duelId(), from, target, invite.stake(), invite.costPerPlayer(), invite.kit(), plugin);
            if (invite.fromReturn() != null) {
                session.storeReturn(from.getUniqueId(), invite.fromReturn());
            } else {
                session.storeReturn(from);
            }
            if (invite.toReturn() != null) {
                session.storeReturn(target.getUniqueId(), invite.toReturn());
            } else {
                session.storeReturn(target);
            }
            sessions.put(from.getUniqueId(), session);
            sessions.put(target.getUniqueId(), session);
            plugin.messages().send(from, "duel-accepted", Map.of("amount", plugin.money(invite.costPerPlayer())));
            plugin.messages().send(target, "duel-accepted", Map.of("amount", plugin.money(invite.costPerPlayer())));
            prepare(session);
            return true;
        }
    }

    public boolean deny(Player target, Player from) {
        synchronized (lock) {
            DuelInvite invite = incoming.get(target.getUniqueId());
            if (invite == null || !invite.from().equals(from.getUniqueId())) {
                plugin.messages().send(target, "duel-no-invite", Map.of("player", from.getName()));
                return false;
            }
            abortInvite(invite, "duel-unconfirmed-refund", false);
            plugin.messages().send(target, "duel-denied", Map.of("player", from.getName()));
            if (from.isOnline()) {
                plugin.messages().send(from, "duel-denied-other", Map.of("player", target.getName()));
            }
            return true;
        }
    }

    public boolean cancel(Player player) {
        synchronized (lock) {
            DuelInvite invite = inviteOf(player.getUniqueId());
            if (invite != null) {
                abortInvite(invite, "duel-cancelled", true);
                return true;
            }
            DuelSession session = sessions.get(player.getUniqueId());
            if (session != null && !session.ended()) {
                leaveArea(player);
                return true;
            }
            plugin.messages().send(player, "duel-no-session");
            return false;
        }
    }

    public void leaveArea(Player player) {
        synchronized (lock) {
            DuelInvite invite = inviteOf(player.getUniqueId());
            if (invite != null) {
                abortInvite(invite, "duel-left-area", true);
                return;
            }
            DuelSession session = sessions.get(player.getUniqueId());
            if (session == null || session.ended()) {
                return;
            }
            draw(session, "duel-left-area");
        }
    }

    public void win(DuelSession session, Player winner, Player loser, String reason) {
        synchronized (lock) {
            if (session == null || !session.markEnded()) {
                return;
            }
            cancelTask(session);
            double pot = Money.round(session.stake() * 2.0);
            double commission = Money.round(pot * (plugin.getConfig().getDouble("duel.commission-percent", 5) / 100.0));
            double prize = Money.round(Math.max(0, pot - commission));
            releaseEscrow(session.duelId());
            refundKitFees(session, winner, loser);
            if (Money.isValid(prize)) {
                plugin.economy().deposit(winner, prize, "duel-prize");
                plugin.receipts().issue(winner, "service-duel-prize", 1, prize);
            }
            plugin.database().update("""
                    UPDATE duels SET winner_uuid = ?, winner_name = ?, ended_at = ?, status = ?
                    WHERE id = ?
                    """, statement -> {
                statement.setString(1, winner.getUniqueId().toString());
                statement.setString(2, winner.getName());
                statement.setLong(3, System.currentTimeMillis());
                statement.setString(4, reason);
                statement.setLong(5, session.duelId());
            });
            plugin.database().addStats(winner.getUniqueId(), winner.getName(), 1, 0, 0, 0, 0, 0, 0, 0);
            plugin.database().addStats(loser.getUniqueId(), loser.getName(), 0, 1, 0, 0, 0, 0, 0, 0);
            if (winner.isOnline()) {
                restore(session, winner);
                plugin.messages().send(winner, "duel-win", Map.of("player", loser.getName(), "amount", plugin.money(prize)));
                Sounds.play(plugin, winner, "success");
            }
            if (loser.isOnline()) {
                restore(session, loser);
                plugin.messages().send(loser, "duel-lose", Map.of("player", winner.getName()));
            }
            sessions.remove(session.player1());
            sessions.remove(session.player2());
            plugin.getServer().broadcast(plugin.messages().component("duel-broadcast-win", Map.of(
                    "winner", winner.getName(),
                    "loser", loser.getName() == null ? "?" : loser.getName(),
                    "amount", plugin.money(prize)
            )));
        }
    }

    public void draw(DuelSession session) {
        draw(session, "duel-draw");
    }

    public void draw(DuelSession session, String messageKey) {
        synchronized (lock) {
            if (session == null || !session.markEnded()) {
                return;
            }
            cancelTask(session);
            refundBoth(session);
            plugin.database().update(
                    "UPDATE duels SET ended_at = ?, status = 'draw' WHERE id = ?",
                    statement -> {
                        statement.setLong(1, System.currentTimeMillis());
                        statement.setLong(2, session.duelId());
                    }
            );
            Player a = Bukkit.getPlayer(session.player1());
            Player b = Bukkit.getPlayer(session.player2());
            if (a != null) {
                restore(session, a);
                plugin.messages().send(a, messageKey);
            }
            if (b != null) {
                restore(session, b);
                plugin.messages().send(b, messageKey);
            }
            sessions.remove(session.player1());
            sessions.remove(session.player2());
        }
    }

    public void forfeit(Player quitter) {
        if (plugin.getConfig().getBoolean("duel.refund-on-quit", true)
                || plugin.getConfig().getBoolean("duel.refund-on-leave-area", true)) {
            DuelInvite invite = inviteOf(quitter.getUniqueId());
            if (invite != null) {
                abortInvite(invite, "duel-unconfirmed-refund", true);
                return;
            }
            DuelSession session = sessions.get(quitter.getUniqueId());
            if (session != null && !session.ended()) {
                draw(session, "duel-left-area");
            }
            return;
        }
        DuelSession session = sessions.get(quitter.getUniqueId());
        if (session == null || session.ended()) {
            cancel(quitter);
            return;
        }
        Player other = session.opponent(quitter);
        if (other == null) {
            draw(session);
            return;
        }
        plugin.messages().send(other, "duel-forfeit", Map.of("player", quitter.getName()));
        win(session, other, quitter, "forfeit");
    }

    public boolean shouldIgnoreLeave(UUID playerId) {
        Long until = ignoreLeaveUntil.get(playerId);
        return until != null && until > System.currentTimeMillis();
    }

    public boolean isInAllowedArea(Player player) {
        return isInAllowedArea(player, player.getLocation());
    }

    public boolean isInAllowedArea(Player player, Location location) {
        DuelInvite invite = inviteOf(player.getUniqueId());
        if (invite != null) {
            return inside(location, "duel.lobby.region");
        }
        DuelSession session = sessions.get(player.getUniqueId());
        if (session == null || session.ended()) {
            return true;
        }
        return inside(location, "duel.arena.region");
    }

    public void refundOrphanedEscrow() {
        for (var row : plugin.database().pendingEscrow()) {
            try {
                org.bukkit.OfflinePlayer player = Bukkit.getOfflinePlayer(row.playerId());
                plugin.economy().deposit(player, row.amount(), "duel-restart-refund");
                plugin.database().markEscrowReleased(row.id());
            } catch (RuntimeException exception) {
                plugin.getLogger().log(Level.SEVERE, "Nie udalo sie zwrocic escrow #" + row.id(), exception);
            }
        }
        plugin.database().update(
                "UPDATE duels SET status = 'refunded-restart', ended_at = ? WHERE status IN ('pending', 'escrow', 'active', 'countdown') AND ended_at IS NULL",
                statement -> statement.setLong(1, System.currentTimeMillis())
        );
    }

    public void shutdown() {
        for (DuelInvite invite : outgoing.values().stream().distinct().toList()) {
            abortInvite(invite, "duel-cancelled", false);
        }
        for (DuelSession session : sessions.values().stream().distinct().toList()) {
            draw(session);
        }
        outgoing.clear();
        incoming.clear();
    }

    private void abortInvite(DuelInvite invite, String messageKey, boolean notify) {
        if (invite == null) {
            return;
        }
        clearInvite(invite);
        refundInvite(invite);
        Player from = Bukkit.getPlayer(invite.from());
        Player to = Bukkit.getPlayer(invite.to());
        teleportBack(from, invite.fromReturn());
        teleportBack(to, invite.toReturn());
        if (notify) {
            if (from != null) {
                plugin.messages().send(from, messageKey, Map.of(
                        "player", invite.toName(),
                        "amount", plugin.money(invite.costPerPlayer())
                ));
            }
            if (to != null) {
                plugin.messages().send(to, messageKey, Map.of(
                        "player", invite.fromName(),
                        "amount", plugin.money(invite.costPerPlayer())
                ));
            }
        }
    }

    private void refundInvite(DuelInvite invite) {
        if (invite.fromCharged()) {
            plugin.economy().deposit(Bukkit.getOfflinePlayer(invite.from()), invite.costPerPlayer(), "duel-unconfirmed-refund");
            invite.setFromCharged(false);
        }
        if (invite.toCharged()) {
            plugin.economy().deposit(Bukkit.getOfflinePlayer(invite.to()), invite.costPerPlayer(), "duel-unconfirmed-refund");
            invite.setToCharged(false);
        }
        if (invite.duelId() > 0) {
            releaseEscrow(invite.duelId());
            plugin.database().update(
                    "UPDATE duels SET ended_at = ?, status = 'cancelled' WHERE id = ? AND ended_at IS NULL",
                    statement -> {
                        statement.setLong(1, System.currentTimeMillis());
                        statement.setLong(2, invite.duelId());
                    }
            );
        }
    }

    private void prepare(DuelSession session) {
        Player a = Bukkit.getPlayer(session.player1());
        Player b = Bukkit.getPlayer(session.player2());
        if (a == null || b == null) {
            draw(session, "duel-unconfirmed-refund");
            return;
        }
        teleportToArena(a, b);
        session.loadout().capture(a);
        session.loadout().capture(b);
        session.loadout().apply(a, session.kit());
        session.loadout().apply(b, session.kit());
        resetCombat(a);
        resetCombat(b);
        session.setState(DuelSession.State.COUNTDOWN);
        plugin.messages().send(a, "duel-arena-tp");
        plugin.messages().send(b, "duel-arena-tp");
        int seconds = Math.max(3, plugin.getConfig().getInt("duel.countdown-seconds", 5));
        startCountdown(session, seconds);
    }

    private void startCountdown(DuelSession session, int seconds) {
        final int[] left = {seconds};
        BukkitTask task = Bukkit.getScheduler().runTaskTimer(plugin, () -> {
            if (session.ended()) {
                return;
            }
            Player a = Bukkit.getPlayer(session.player1());
            Player b = Bukkit.getPlayer(session.player2());
            if (a == null || b == null) {
                draw(session, "duel-unconfirmed-refund");
                return;
            }
            if (left[0] > 0) {
                plugin.messages().send(a, "duel-countdown", Map.of("seconds", String.valueOf(left[0])));
                plugin.messages().send(b, "duel-countdown", Map.of("seconds", String.valueOf(left[0])));
                left[0]--;
                return;
            }
            session.setState(DuelSession.State.FIGHTING);
            plugin.messages().send(a, "duel-start");
            plugin.messages().send(b, "duel-start");
            Sounds.play(plugin, a, "duel-start");
            Sounds.play(plugin, b, "duel-start");
            plugin.database().update("UPDATE duels SET status = 'active' WHERE id = ?",
                    statement -> statement.setLong(1, session.duelId()));
            cancelTask(session);
            int duration = Math.max(10, plugin.getConfig().getInt("duel.duration-seconds", 180));
            session.setTask(Bukkit.getScheduler().runTaskLater(plugin, () -> {
                if (plugin.getConfig().getBoolean("duel.refund-on-draw", true)) {
                    draw(session);
                }
            }, duration * 20L));
        }, 0L, 20L);
        session.setTask(task);
    }

    private void teleportToLobby(Player a, Player b) {
        Location lobby = loc("duel.lobby", -88.1f);
        Location lobbyB = loc("duel.lobby", -88.1f);
        if (lobby == null) {
            return;
        }
        if (lobbyB != null) {
            lobbyB = lobbyB.clone().add(0, 0, 1.2);
        }
        grace(a);
        grace(b);
        a.teleport(lobby);
        b.teleport(lobbyB == null ? lobby : lobbyB);
    }

    private void teleportToArena(Player a, Player b) {
        Location first = loc("duel.arena.player1", 90f);
        Location second = loc("duel.arena.player2", -90f);
        if (first == null || second == null) {
            plugin.messages().send(a, "duel-arena-missing");
            plugin.messages().send(b, "duel-arena-missing");
            return;
        }
        grace(a);
        grace(b);
        a.teleport(first);
        b.teleport(second);
    }

    private void teleportBack(Player player, Location back) {
        if (player == null || !player.isOnline() || back == null || back.getWorld() == null) {
            return;
        }
        grace(player);
        player.teleport(back);
    }

    private void grace(Player player) {
        ignoreLeaveUntil.put(player.getUniqueId(), System.currentTimeMillis() + 3500L);
    }

    private Location loc(String path, float fallbackYaw) {
        ConfigurationSection section = plugin.getConfig().getConfigurationSection(path);
        if (section == null) {
            return null;
        }
        String worldName = section.getString("world", plugin.getConfig().getString("duel.arena.world", "spawn"));
        World world = resolveWorld(worldName);
        if (world == null) {
            return null;
        }
        return new Location(
                world,
                section.getDouble("x"),
                section.getDouble("y"),
                section.getDouble("z"),
                (float) section.getDouble("yaw", fallbackYaw),
                (float) section.getDouble("pitch", 0.0)
        );
    }

    private World resolveWorld(String worldName) {
        if (worldName == null || worldName.isBlank()) {
            return null;
        }
        World world = Bukkit.getWorld(worldName);
        if (world != null) {
            return world;
        }
        int colon = worldName.indexOf(':');
        if (colon >= 0) {
            return Bukkit.getWorld(worldName.substring(colon + 1));
        }
        return Bukkit.getWorld("minecraft:" + worldName);
    }

    private boolean inside(Location location, String path) {
        ConfigurationSection section = plugin.getConfig().getConfigurationSection(path);
        if (section == null || location == null || location.getWorld() == null) {
            return true;
        }
        String worldName = plugin.getConfig().getString(path.replace(".region", ".world"),
                plugin.getConfig().getString("duel.arena.world", "spawn"));
        World expected = resolveWorld(worldName);
        if (expected != null && !expected.equals(location.getWorld())) {
            return false;
        }
        double minX = Math.min(section.getDouble("min.x"), section.getDouble("max.x"));
        double maxX = Math.max(section.getDouble("min.x"), section.getDouble("max.x"));
        double minY = Math.min(section.getDouble("min.y"), section.getDouble("max.y"));
        double maxY = Math.max(section.getDouble("min.y"), section.getDouble("max.y"));
        double minZ = Math.min(section.getDouble("min.z"), section.getDouble("max.z"));
        double maxZ = Math.max(section.getDouble("min.z"), section.getDouble("max.z"));
        double x = location.getX();
        double y = location.getY();
        double z = location.getZ();
        return x >= minX && x <= maxX && y >= minY && y <= maxY && z >= minZ && z <= maxZ;
    }

    private void resetCombat(Player player) {
        if (plugin.getConfig().getBoolean("duel.restore-health", true)) {
            var attribute = player.getAttribute(Attribute.MAX_HEALTH);
            double max = attribute == null ? 20.0 : attribute.getValue();
            player.setHealth(max);
            player.setFoodLevel(20);
            player.setSaturation(20f);
            player.setFireTicks(0);
            for (PotionEffect effect : player.getActivePotionEffects()) {
                player.removePotionEffect(effect.getType());
            }
        }
        if (player.getGameMode() == GameMode.SPECTATOR) {
            player.setGameMode(GameMode.SURVIVAL);
        }
    }

    private void restore(DuelSession session, Player player) {
        session.loadout().restore(player);
        Location back = session.returnLocation(player.getUniqueId());
        if (back != null && back.getWorld() != null) {
            grace(player);
            player.teleport(back);
        }
        resetCombat(player);
    }

    private void addEscrow(long duelId, UUID playerId, double amount) {
        plugin.database().update("""
                INSERT INTO duel_escrow (duel_id, player_uuid, amount, released)
                VALUES (?, ?, ?, 0)
                """, statement -> {
            statement.setLong(1, duelId);
            statement.setString(2, playerId.toString());
            statement.setDouble(3, amount);
        });
    }

    private void releaseEscrow(long duelId) {
        plugin.database().update("UPDATE duel_escrow SET released = 1 WHERE duel_id = ? AND released = 0",
                statement -> statement.setLong(1, duelId));
    }

    private void refundBoth(DuelSession session) {
        releaseEscrow(session.duelId());
        org.bukkit.OfflinePlayer oa = Bukkit.getOfflinePlayer(session.player1());
        org.bukkit.OfflinePlayer ob = Bukkit.getOfflinePlayer(session.player2());
        plugin.economy().deposit(oa, session.costPerPlayer(), "duel-refund");
        plugin.economy().deposit(ob, session.costPerPlayer(), "duel-refund");
    }

    private void refundKitFees(DuelSession session, Player winner, Player loser) {
        double extra = Money.round(session.costPerPlayer() - session.stake());
        if (!Money.isValid(extra)) {
            return;
        }
        plugin.economy().deposit(winner, extra, "duel-kit-fee-refund");
        plugin.economy().deposit(loser, extra, "duel-kit-fee-refund");
    }

    private void expire(DuelInvite invite) {
        synchronized (lock) {
            DuelInvite current = outgoing.get(invite.from());
            if (current != invite) {
                return;
            }
            abortInvite(invite, "duel-expired", true);
        }
    }

    private void clearInvite(DuelInvite invite) {
        outgoing.remove(invite.from(), invite);
        incoming.remove(invite.to(), invite);
    }

    private void cancelTask(DuelSession session) {
        BukkitTask task = session.task();
        if (task != null) {
            task.cancel();
            session.setTask(null);
        }
    }
}

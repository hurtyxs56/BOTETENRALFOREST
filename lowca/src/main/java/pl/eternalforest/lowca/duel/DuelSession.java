package pl.eternalforest.lowca.duel;

import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.entity.Player;
import org.bukkit.scheduler.BukkitTask;
import pl.eternalforest.lowca.LowcaPlugin;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

public final class DuelSession {
    public enum State { COUNTDOWN, FIGHTING, ENDED }

    private final long duelId;
    private final UUID player1;
    private final UUID player2;
    private final double stake;
    private final double costPerPlayer;
    private final DuelKit kit;
    private final DuelLoadout loadout;
    private final Map<UUID, Location> returns = new ConcurrentHashMap<>();
    private final AtomicBoolean ended = new AtomicBoolean(false);
    private volatile State state = State.COUNTDOWN;
    private volatile BukkitTask task;

    public DuelSession(long duelId, Player a, Player b, double stake, double costPerPlayer, DuelKit kit, LowcaPlugin plugin) {
        this.duelId = duelId;
        this.player1 = a.getUniqueId();
        this.player2 = b.getUniqueId();
        this.stake = stake;
        this.costPerPlayer = costPerPlayer;
        this.kit = kit == null ? DuelKit.DIAMOND : kit;
        this.loadout = new DuelLoadout(plugin);
    }

    public long duelId() {
        return duelId;
    }

    public UUID player1() {
        return player1;
    }

    public UUID player2() {
        return player2;
    }

    public double stake() {
        return stake;
    }

    public double costPerPlayer() {
        return costPerPlayer;
    }

    public DuelKit kit() {
        return kit;
    }

    public DuelLoadout loadout() {
        return loadout;
    }

    public boolean ended() {
        return ended.get();
    }

    public boolean markEnded() {
        return ended.compareAndSet(false, true);
    }

    public State state() {
        return state;
    }

    public void setState(State state) {
        this.state = state;
    }

    public BukkitTask task() {
        return task;
    }

    public void setTask(BukkitTask task) {
        this.task = task;
    }

    public boolean isParticipant(UUID uuid) {
        return player1.equals(uuid) || player2.equals(uuid);
    }

    public UUID opponentId(UUID uuid) {
        return player1.equals(uuid) ? player2 : player1;
    }

    public Player opponent(Player player) {
        return Bukkit.getPlayer(opponentId(player.getUniqueId()));
    }

    public void storeReturn(Player player) {
        returns.put(player.getUniqueId(), player.getLocation().clone());
    }

    public void storeReturn(UUID uuid, Location location) {
        if (location != null) {
            returns.put(uuid, location.clone());
        }
    }

    public Location returnLocation(UUID uuid) {
        return returns.get(uuid);
    }
}

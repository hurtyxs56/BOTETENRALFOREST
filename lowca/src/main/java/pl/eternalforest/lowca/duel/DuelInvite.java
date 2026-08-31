package pl.eternalforest.lowca.duel;

import org.bukkit.Location;

import java.util.UUID;

public final class DuelInvite {
    private final UUID from;
    private final String fromName;
    private final UUID to;
    private final String toName;
    private final double stake;
    private final double costPerPlayer;
    private final DuelKit kit;
    private final long expiresAt;
    private long duelId;
    private boolean fromCharged;
    private boolean toCharged;
    private Location fromReturn;
    private Location toReturn;

    public DuelInvite(UUID from, String fromName, UUID to, String toName, double stake, double costPerPlayer,
                      DuelKit kit, long expiresAt) {
        this.from = from;
        this.fromName = fromName;
        this.to = to;
        this.toName = toName;
        this.stake = stake;
        this.costPerPlayer = costPerPlayer;
        this.kit = kit;
        this.expiresAt = expiresAt;
    }

    public UUID from() {
        return from;
    }

    public String fromName() {
        return fromName;
    }

    public UUID to() {
        return to;
    }

    public String toName() {
        return toName;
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

    public boolean expired() {
        return System.currentTimeMillis() > expiresAt;
    }

    public long duelId() {
        return duelId;
    }

    public void setDuelId(long duelId) {
        this.duelId = duelId;
    }

    public boolean fromCharged() {
        return fromCharged;
    }

    public void setFromCharged(boolean fromCharged) {
        this.fromCharged = fromCharged;
    }

    public boolean toCharged() {
        return toCharged;
    }

    public void setToCharged(boolean toCharged) {
        this.toCharged = toCharged;
    }

    public Location fromReturn() {
        return fromReturn;
    }

    public void setFromReturn(Location fromReturn) {
        this.fromReturn = fromReturn;
    }

    public Location toReturn() {
        return toReturn;
    }

    public void setToReturn(Location toReturn) {
        this.toReturn = toReturn;
    }

    public boolean isParticipant(UUID uuid) {
        return from.equals(uuid) || to.equals(uuid);
    }
}

package pl.eternalforest.lowca.npc;

public interface NpcIntegration {
    String id();

    boolean isAvailable();

    boolean enable();

    void disable();
}

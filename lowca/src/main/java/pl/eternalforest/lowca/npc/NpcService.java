package pl.eternalforest.lowca.npc;

import org.bukkit.entity.Player;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.integrations.znpcs.ZNPCsHook;
import pl.eternalforest.lowca.utils.Perms;

import java.util.ArrayList;
import java.util.List;

public final class NpcService {
    private final LowcaPlugin plugin;
    private final List<NpcIntegration> integrations = new ArrayList<>();
    private NpcIntegration active;

    public NpcService(LowcaPlugin plugin) {
        this.plugin = plugin;
        this.integrations.add(new ZNPCsHook(plugin, plugin.znpcs()));
    }

    public void start() {
        if (!plugin.getConfig().getBoolean("npc.enabled", true)) {
            plugin.getLogger().info("Integracja NPC jest wylaczona w konfiguracji.");
            return;
        }
        for (NpcIntegration integration : integrations) {
            if (integration.enable()) {
                active = integration;
                plugin.getLogger().info("Aktywowano integracje NPC: " + integration.id());
                return;
            }
        }
        plugin.getLogger().info("ZNPCs nie zostało znalezione. Integracja NPC została wyłączona.");
    }

    public void stop() {
        if (active != null) {
            active.disable();
            active = null;
        }
    }

    public void reload() {
        stop();
        start();
    }

    public boolean available() {
        return active != null && active.isAvailable();
    }

    public boolean openHunterMenu(Player player) {
        if (!Perms.canUseMenu(player)) {
            plugin.messages().send(player, "menu-no-permission");
            return false;
        }
        plugin.guis().openHunter(player);
        return true;
    }
}

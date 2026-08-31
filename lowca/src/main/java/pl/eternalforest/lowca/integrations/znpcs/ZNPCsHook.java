package pl.eternalforest.lowca.integrations.znpcs;

import org.bukkit.plugin.Plugin;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.npc.NpcIntegration;

import java.util.List;

public final class ZNPCsHook implements NpcIntegration {
    private static final List<String> PLUGIN_NAMES = List.of("ZNPCsPlus", "ServersNPC", "ZNPCs", "znpcs");

    private final LowcaPlugin plugin;
    private final ZNPCsManager manager;
    private ZNPCsListener listener;
    private boolean available;

    public ZNPCsHook(LowcaPlugin plugin, ZNPCsManager manager) {
        this.plugin = plugin;
        this.manager = manager;
    }

    @Override
    public String id() {
        return "ZNPCs";
    }

    @Override
    public boolean isAvailable() {
        return available;
    }

    @Override
    public boolean enable() {
        disable();
        if (!plugin.getConfig().getBoolean("npc.enabled", true)) {
            return false;
        }
        if (!plugin.getConfig().getBoolean("npc.integration.znpcs", true)) {
            plugin.getLogger().info("Integracja ZNPCs zostala wylaczona w konfiguracji (npc.integration.znpcs: false).");
            return false;
        }
        Plugin znpcs = findPlugin();
        if (znpcs == null || !znpcs.isEnabled()) {
            return false;
        }
        manager.reload();
        listener = new ZNPCsListener(plugin, manager);
        if (!listener.register()) {
            plugin.getLogger().warning("Znaleziono " + znpcs.getName()
                    + ", ale nie wykryto zdarzenia klikniecia NPC. Integracja moze nie dzialac.");
        }
        available = true;
        plugin.getLogger().info("Wykryto " + znpcs.getName() + " " + znpcs.getPluginMeta().getVersion()
                + ". Integracja NPC Łowcy jest aktywna.");
        return true;
    }

    @Override
    public void disable() {
        if (listener != null) {
            listener.unregister();
            listener = null;
        }
        available = false;
    }

    public ZNPCsManager manager() {
        return manager;
    }

    public static Plugin findPlugin(LowcaPlugin plugin) {
        for (String name : PLUGIN_NAMES) {
            Plugin found = plugin.getServer().getPluginManager().getPlugin(name);
            if (found != null) {
                return found;
            }
        }
        for (Plugin installed : plugin.getServer().getPluginManager().getPlugins()) {
            String name = installed.getName();
            if (name != null && name.toLowerCase().contains("znpc")) {
                return installed;
            }
        }
        return null;
    }

    private Plugin findPlugin() {
        return findPlugin(plugin);
    }
}

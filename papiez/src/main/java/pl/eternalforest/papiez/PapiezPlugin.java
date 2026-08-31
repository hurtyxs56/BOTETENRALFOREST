package pl.eternalforest.papiez;

import org.bukkit.NamespacedKey;
import org.bukkit.command.PluginCommand;
import org.bukkit.plugin.java.JavaPlugin;
import pl.eternalforest.papiez.chest.ChestListener;
import pl.eternalforest.papiez.chest.ChestManager;
import pl.eternalforest.papiez.command.PapiezCommand;
import pl.eternalforest.papiez.config.DataStore;
import pl.eternalforest.papiez.event.EventManager;
import pl.eternalforest.papiez.event.EventScheduler;
import pl.eternalforest.papiez.gui.ChatPrompt;
import pl.eternalforest.papiez.gui.GuiListener;
import pl.eternalforest.papiez.gui.GuiManager;
import pl.eternalforest.papiez.item.ItemFactory;
import pl.eternalforest.papiez.key.KeyDropListener;
import pl.eternalforest.papiez.key.KeyThrowService;
import pl.eternalforest.papiez.pack.ResourcePackService;
import pl.eternalforest.papiez.placeholder.PapiezExpansion;

public final class PapiezPlugin extends JavaPlugin {
    private DataStore data;
    private Messages messages;
    private ItemFactory items;
    private EventManager events;
    private EventScheduler scheduler;
    private KeyThrowService keys;
    private ChestManager chests;
    private GuiManager guis;
    private ChatPrompt prompts;
    private ResourcePackService packs;
    private NamespacedKey itemIdKey;
    private NamespacedKey entityTypeKey;
    private NamespacedKey guiActionKey;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        itemIdKey = new NamespacedKey(this, "id");
        entityTypeKey = new NamespacedKey(this, "entity");
        guiActionKey = new NamespacedKey(this, "gui");
        messages = new Messages(this);
        data = new DataStore(this);
        data.ensureToday();
        items = new ItemFactory(this);
        keys = new KeyThrowService(this);
        chests = new ChestManager(this);
        events = new EventManager(this);
        scheduler = new EventScheduler(this);
        guis = new GuiManager(this);
        prompts = new ChatPrompt(this);
        packs = new ResourcePackService(this);

        PapiezCommand command = new PapiezCommand(this);
        PluginCommand pluginCommand = getCommand("papiez");
        if (pluginCommand != null) {
            pluginCommand.setExecutor(command);
            pluginCommand.setTabCompleter(command);
        }

        getServer().getPluginManager().registerEvents(new GuiListener(this), this);
        getServer().getPluginManager().registerEvents(new KeyDropListener(this), this);
        getServer().getPluginManager().registerEvents(new ChestListener(this), this);
        getServer().getPluginManager().registerEvents(prompts, this);
        getServer().getPluginManager().registerEvents(packs, this);

        packs.enable();
        chests.load();
        events.cleanupLeftovers();
        scheduler.start();
        hookPlaceholderApi();
        getLogger().info("Papież Event gotowy. Strefa: Europe/Warsaw, godzina "
                + getConfig().getInt("event.hour", 21) + ":"
                + String.format("%02d", getConfig().getInt("event.minute", 37)) + ".");
    }

    @Override
    public void onDisable() {
        if (scheduler != null) {
            scheduler.stop();
        }
        if (events != null && events.running()) {
            events.stop(false);
        }
        if (packs != null) {
            packs.disable();
        }
        if (data != null) {
            data.save();
        }
    }

    public void reloadAll() {
        reloadConfig();
        data.reload();
        data.ensureToday();
        packs.reload();
        chests.load();
    }

    private void hookPlaceholderApi() {
        if (getServer().getPluginManager().getPlugin("PlaceholderAPI") == null) {
            return;
        }
        try {
            new PapiezExpansion(this).register();
            getLogger().info("Podpięto PlaceholderAPI (%papiez_keys_display%).");
        } catch (RuntimeException exception) {
            getLogger().warning("Nie udało się zarejestrować PlaceholderAPI: " + exception.getMessage());
        }
    }

    public DataStore data() {
        return data;
    }

    public Messages messages() {
        return messages;
    }

    public ItemFactory items() {
        return items;
    }

    public EventManager events() {
        return events;
    }

    public KeyThrowService keys() {
        return keys;
    }

    public ChestManager chests() {
        return chests;
    }

    public GuiManager guis() {
        return guis;
    }

    public ChatPrompt prompts() {
        return prompts;
    }

    public ResourcePackService packs() {
        return packs;
    }

    public java.io.File pluginFile() {
        return getFile();
    }

    public NamespacedKey itemIdKey() {
        return itemIdKey;
    }

    public NamespacedKey entityTypeKey() {
        return entityTypeKey;
    }

    public NamespacedKey guiActionKey() {
        return guiActionKey;
    }
}

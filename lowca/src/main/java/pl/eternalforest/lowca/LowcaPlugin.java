package pl.eternalforest.lowca;

import org.bukkit.command.PluginCommand;
import org.bukkit.plugin.java.JavaPlugin;
import pl.eternalforest.lowca.bounty.BountyListener;
import pl.eternalforest.lowca.bounty.BountyManager;
import pl.eternalforest.lowca.commands.BountyCommand;
import pl.eternalforest.lowca.commands.DuelCommand;
import pl.eternalforest.lowca.commands.LowcaCommand;
import pl.eternalforest.lowca.database.Database;
import pl.eternalforest.lowca.discord.DiscordWebhook;
import pl.eternalforest.lowca.duel.DuelListener;
import pl.eternalforest.lowca.duel.DuelManager;
import pl.eternalforest.lowca.duel.KitService;
import pl.eternalforest.lowca.economy.DisabledEconomy;
import pl.eternalforest.lowca.economy.EconomyService;
import pl.eternalforest.lowca.economy.VaultEconomy;
import pl.eternalforest.lowca.gui.GuiListener;
import pl.eternalforest.lowca.gui.GuiManager;
import pl.eternalforest.lowca.integrations.znpcs.ZNPCsManager;
import pl.eternalforest.lowca.listeners.PlayerSafetyListener;
import pl.eternalforest.lowca.npc.NpcService;
import pl.eternalforest.lowca.receipts.ReceiptService;
import pl.eternalforest.lowca.utils.Cooldowns;
import pl.eternalforest.lowca.utils.ConfigMigrator;
import pl.eternalforest.lowca.utils.ItemActions;
import pl.eternalforest.lowca.utils.Money;

import java.util.logging.Level;

public final class LowcaPlugin extends JavaPlugin {
    private Database database;
    private EconomyService economy;
    private Messages messages;
    private DiscordWebhook discord;
    private ReceiptService receipts;
    private BountyManager bounties;
    private DuelManager duels;
    private KitService kits;
    private GuiManager guis;
    private ItemActions itemActions;
    private Cooldowns cooldowns;
    private NpcService npcs;
    private ZNPCsManager znpcs;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        int migrated = ConfigMigrator.apply(this);
        if (migrated > 0) {
            getLogger().info("Dopisano brakujące wpisy konfiguracji Łowcy (arena, lobby, zestawy, zwroty).");
        }
        messages = new Messages(this);
        itemActions = new ItemActions(this);
        cooldowns = new Cooldowns();
        try {
            database = new Database(this);
            database.open();
        } catch (RuntimeException exception) {
            getLogger().log(Level.SEVERE, "Nie udalo sie otworzyc bazy danych. Plugin zostaje wylaczony.", exception);
            getServer().getPluginManager().disablePlugin(this);
            return;
        }
        economy = resolveEconomy();
        discord = new DiscordWebhook(this);
        receipts = new ReceiptService(this);
        receipts.load();
        bounties = new BountyManager(this);
        duels = new DuelManager(this);
        kits = new KitService(this);
        kits.load();
        znpcs = new ZNPCsManager(this);
        npcs = new NpcService(this);
        guis = new GuiManager(this);

        registerCommand("lowca", new LowcaCommand(this));
        registerCommand("duel", new DuelCommand(this));
        registerCommand("bounty", new BountyCommand(this));

        getServer().getPluginManager().registerEvents(new GuiListener(this), this);
        getServer().getPluginManager().registerEvents(new DuelListener(this), this);
        getServer().getPluginManager().registerEvents(new BountyListener(this), this);
        getServer().getPluginManager().registerEvents(new PlayerSafetyListener(this), this);

        npcs.start();
        duels.refundOrphanedEscrow();
        getServer().getScheduler().runTaskTimer(this, () -> bounties.expireDue(), 20L * 60, 20L * 60);
        registerPlaceholders();
        getLogger().info("ŁOWCA wlaczony. Baza: " + (database.isMysql() ? "MySQL" : "SQLite")
                + ", ekonomia: " + (economy.isEnabled() ? "Vault" : "wylaczona")
                + ", NPC: " + (npcs.available() ? "ZNPCs" : "wylaczone") + ".");
    }

    @Override
    public void onDisable() {
        getServer().getScheduler().cancelTasks(this);
        if (duels != null) {
            duels.shutdown();
        }
        if (npcs != null) {
            npcs.stop();
        }
        if (database != null) {
            database.close();
        }
    }

    public void reloadLowca() {
        ConfigMigrator.apply(this);
        reloadConfig();
        messages = new Messages(this);
        if (znpcs != null) {
            znpcs.reload();
        }
        if (npcs != null) {
            npcs.reload();
        }
        if (kits != null) {
            kits.load();
        }
        economy = resolveEconomy();
    }

    public String money(double amount) {
        return Money.format(amount, getConfig().getString("server.currency-suffix", "$"));
    }

    public Database database() {
        return database;
    }

    public EconomyService economy() {
        return economy;
    }

    public Messages messages() {
        return messages;
    }

    public DiscordWebhook discord() {
        return discord;
    }

    public ReceiptService receipts() {
        return receipts;
    }

    public BountyManager bounties() {
        return bounties;
    }

    public DuelManager duels() {
        return duels;
    }

    public KitService kits() {
        return kits;
    }

    public GuiManager guis() {
        return guis;
    }

    public ItemActions itemActions() {
        return itemActions;
    }

    public Cooldowns cooldowns() {
        return cooldowns;
    }

    public NpcService npcs() {
        return npcs;
    }

    public ZNPCsManager znpcs() {
        return znpcs;
    }

    private EconomyService resolveEconomy() {
        if (!getConfig().getBoolean("economy.enabled", true)) {
            getLogger().info("Ekonomia zostala wylaczona w konfiguracji.");
            return new DisabledEconomy();
        }
        if (getServer().getPluginManager().getPlugin("Vault") == null) {
            getLogger().warning("Vault nie zostalo znalezione. Ekonomia wylaczona.");
            return new DisabledEconomy();
        }
        try {
            VaultEconomy vault = new VaultEconomy(this);
            if (!vault.isEnabled()) {
                return new DisabledEconomy();
            }
            return vault;
        } catch (NoClassDefFoundError error) {
            getLogger().warning("VaultAPI niedostepne. Ekonomia wylaczona.");
            return new DisabledEconomy();
        }
    }

    private void registerCommand(String name, Object executor) {
        PluginCommand command = getCommand(name);
        if (command == null) {
            getLogger().warning("Brak komendy " + name + " w plugin.yml");
            return;
        }
        if (executor instanceof org.bukkit.command.CommandExecutor commandExecutor) {
            command.setExecutor(commandExecutor);
        }
        if (executor instanceof org.bukkit.command.TabCompleter tabCompleter) {
            command.setTabCompleter(tabCompleter);
        }
    }

    private void registerPlaceholders() {
        if (getServer().getPluginManager().getPlugin("PlaceholderAPI") == null) {
            return;
        }
        try {
            Class<?> expansion = Class.forName("pl.eternalforest.lowca.placeholder.LowcaExpansion");
            Object instance = expansion.getConstructor(LowcaPlugin.class).newInstance(this);
            expansion.getMethod("register").invoke(instance);
            getLogger().info("Zarejestrowano placeholdery PlaceholderAPI.");
        } catch (ReflectiveOperationException exception) {
            getLogger().log(Level.WARNING, "Nie udalo sie zarejestrowac PlaceholderAPI.", exception);
        }
    }
}

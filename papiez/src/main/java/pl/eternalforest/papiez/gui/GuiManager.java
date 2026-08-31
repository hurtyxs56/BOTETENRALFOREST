package pl.eternalforest.papiez.gui;

import org.bukkit.Bukkit;
import org.bukkit.Material;
import org.bukkit.entity.Player;
import org.bukkit.event.inventory.ClickType;
import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.ItemStack;
import org.bukkit.scheduler.BukkitTask;
import pl.eternalforest.papiez.PapiezPlugin;
import pl.eternalforest.papiez.chest.ChestManager;
import pl.eternalforest.papiez.chest.PlacedChest;
import pl.eternalforest.papiez.util.Effects;
import pl.eternalforest.papiez.util.Text;
import pl.eternalforest.papiez.util.WarsawTime;
import pl.eternalforest.papiez.util.WeightedRoll;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

public final class GuiManager {
    private final PapiezPlugin plugin;
    private final Map<UUID, BukkitTask> crateTasks = new HashMap<>();
    private final Map<UUID, Boolean> cratePaid = new HashMap<>();

    public GuiManager(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    public void openMain(Player player) {
        GuiHolder holder = new GuiHolder("main");
        Inventory inventory = Bukkit.createInventory(holder, 54, Text.parse(plugin.getConfig().getString("gui.title", "&6&lPAPIEŻ EVENT")));
        holder.inventory(inventory);
        fill(inventory);
        boolean enabled = plugin.getConfig().getBoolean("event.enabled", true);
        boolean throwing = plugin.getConfig().getBoolean("keys.throwing-enabled", true);
        inventory.setItem(10, icon(Material.ENDER_PEARL, "&aUstaw spawn Papieża", List.of("&7Kliknij, aby zapisać Twoją pozycję."), "set-spawn"));
        inventory.setItem(11, icon(Material.OAK_BOAT, "&aUstaw start barki", List.of("&7Początek rejsu Papieża."), "set-boat-start"));
        inventory.setItem(12, icon(Material.SPRUCE_BOAT, "&aUstaw koniec barki", List.of("&7Miejsce dopłynięcia."), "set-boat-end"));
        inventory.setItem(13, icon(Material.ARMOR_STAND, "&eSposób pojawienia", List.of("&7Aktualnie: &f" + appearance(), "&eKliknij, aby zmienić."), "appearance"));
        inventory.setItem(14, icon(Material.CLOCK, "&eUstaw godzinę", List.of("&7Teraz: &f" + hourLabel(), "&7Strefa: &fEurope/Warsaw", "&eKliknij, aby edytować."), "hour"));
        inventory.setItem(15, icon(enabled ? Material.LIME_DYE : Material.GRAY_DYE, enabled ? "&aEvent włączony" : "&cEvent wyłączony", List.of("&eKliknij, aby przełączyć."), "toggle-event"));
        inventory.setItem(16, icon(throwing ? Material.GOLD_NUGGET : Material.BARRIER, throwing ? "&aWyrzucanie kluczy: ON" : "&cWyrzucanie kluczy: OFF", List.of("&eKliknij, aby przełączyć."), "toggle-throw"));
        inventory.setItem(19, icon(Material.GOLD_INGOT, "&6Szanse 1–4 kluczy", chancesLore(), "chances"));
        inventory.setItem(20, icon(Material.TARGET, "&aUstaw miejsce wyrzucania", List.of("&7Klucze będą leciały z tej pozycji."), "set-key-location"));
        inventory.setItem(21, icon(Material.WRITABLE_BOOK, "&eUstaw wiadomości", List.of("&7Edycja komunikatów eventu."), "messages"));
        inventory.setItem(22, icon(Material.MUSIC_DISC_PIGSTEP, "&eUstaw muzykę", List.of("&7Dźwięk znikania i wyrzucania."), "music"));
        inventory.setItem(23, icon(Material.FIREWORK_ROCKET, "&eUstaw efekty", List.of("&7Particle i dźwięki."), "effects"));
        inventory.setItem(28, icon(Material.EMERALD, "&aTestuj event", List.of("&7Uruchamia event pomijając godzinę 21:37."), "test-event"));
        inventory.setItem(29, icon(Material.GOLD_NUGGET, "&6Testuj wyrzucanie klucza", List.of("&7Animacja + fizyczny Klucz Papieża."), "test-key"));
        inventory.setItem(30, icon(Material.GUNPOWDER, "&cTestuj znikanie Papieża", List.of("&7Muzyka, particle i despawn."), "test-disappear"));
        inventory.setItem(31, icon(Material.GOLD_NUGGET, "&6Daj Klucz Papieża", List.of("&7Własny przedmiot z modelem Papieża."), "give-key"));
        inventory.setItem(32, icon(Material.GOLD_BLOCK, "&6Daj Skrzynkę Papieża", List.of("&7Własny model skrzynki."), "give-chest"));
        inventory.setItem(40, icon(Material.PAPER, "&fStatus", statusLore(), "status"));
        inventory.setItem(49, icon(Material.BARRIER, "&cZamknij", List.of(), "close"));
        player.openInventory(inventory);
        Effects.playGui(plugin, player);
    }

    public void openChances(Player player) {
        GuiHolder holder = new GuiHolder("chances");
        Inventory inventory = Bukkit.createInventory(holder, 27, Text.parse(plugin.getConfig().getString("gui.chances-title", "&6Szanse kluczy 1–4")));
        holder.inventory(inventory);
        fill(inventory);
        for (int amount = 1; amount <= 4; amount++) {
            int weight = plugin.getConfig().getInt("keys.chances." + amount, amount == 4 ? 5 : 50);
            inventory.setItem(10 + amount, icon(Material.GOLD_NUGGET, "&6" + amount + " " + WeightedRoll.keyWord(amount),
                    List.of("&7Szansa: &e" + weight + "%", "&aLPM &7+5  &cPPM &7-5", "&8Suma jest normalizowana przy losowaniu."),
                    "chance-" + amount));
        }
        inventory.setItem(22, icon(Material.ARROW, "&7Powrót", List.of(), "back"));
        player.openInventory(inventory);
        Effects.playGui(plugin, player);
    }

    public void openMessages(Player player) {
        GuiHolder holder = new GuiHolder("messages");
        Inventory inventory = Bukkit.createInventory(holder, 27, Text.parse(plugin.getConfig().getString("gui.messages-title", "&6Wiadomości")));
        holder.inventory(inventory);
        fill(inventory);
        inventory.setItem(11, icon(Material.GOLD_NUGGET, "&ePo wyrzuceniu klucza", List.of(plugin.getConfig().getString("messages.throw-one", "")), "edit-throw-one"));
        inventory.setItem(13, icon(Material.BOOK, "&6Po wszystkich kluczach", List.of(plugin.getConfig().getString("messages.throw-done", "")), "edit-throw-done"));
        inventory.setItem(15, icon(Material.NAME_TAG, "&eActionbar licznika", List.of(plugin.getConfig().getString("messages.actionbar", "")), "edit-actionbar"));
        inventory.setItem(22, icon(Material.ARROW, "&7Powrót", List.of(), "back"));
        player.openInventory(inventory);
        Effects.playGui(plugin, player);
    }

    public void openMusic(Player player) {
        GuiHolder holder = new GuiHolder("music");
        Inventory inventory = Bukkit.createInventory(holder, 27, Text.parse(plugin.getConfig().getString("gui.music-title", "&6Muzyka i dźwięki")));
        holder.inventory(inventory);
        fill(inventory);
        boolean enabled = plugin.getConfig().getBoolean("sounds.disappear.enabled", true);
        inventory.setItem(11, icon(enabled ? Material.LIME_DYE : Material.GRAY_DYE, enabled ? "&aMuzyka znikania: ON" : "&cMuzyka znikania: OFF", List.of(), "toggle-disappear-sound"));
        inventory.setItem(13, icon(Material.MUSIC_DISC_PIGSTEP, "&6Dźwięk znikania", List.of("&7" + plugin.getConfig().getString("sounds.disappear.sound", "MUSIC_DISC_PIGSTEP"), "&eKliknij i wpisz nową nazwę na czacie."), "edit-disappear-sound"));
        inventory.setItem(15, icon(Material.NOTE_BLOCK, "&eOdtwórz teraz", List.of("&7Test muzyki w promieniu konfiguracji."), "play-disappear"));
        inventory.setItem(22, icon(Material.ARROW, "&7Powrót", List.of(), "back"));
        player.openInventory(inventory);
        Effects.playGui(plugin, player);
    }

    public void openEffects(Player player) {
        GuiHolder holder = new GuiHolder("effects");
        Inventory inventory = Bukkit.createInventory(holder, 27, Text.parse(plugin.getConfig().getString("gui.effects-title", "&6Efekty")));
        holder.inventory(inventory);
        fill(inventory);
        inventory.setItem(11, toggle("particles.throw.enabled", "&eParticle wyrzucania", "toggle-throw-particle"));
        inventory.setItem(13, toggle("particles.chest-open.enabled", "&eParticle skrzynki", "toggle-chest-particle"));
        inventory.setItem(15, toggle("particles.disappear.enabled", "&eParticle znikania", "toggle-disappear-particle"));
        inventory.setItem(20, toggle("items.key.glow", "&6Poświata klucza", "toggle-key-glow"));
        inventory.setItem(22, icon(Material.ARROW, "&7Powrót", List.of(), "back"));
        player.openInventory(inventory);
        Effects.playGui(plugin, player);
    }

    public void openHour(Player player) {
        GuiHolder holder = new GuiHolder("hour");
        Inventory inventory = Bukkit.createInventory(holder, 27, Text.parse(plugin.getConfig().getString("gui.hour-title", "&6Godzina eventu")));
        holder.inventory(inventory);
        fill(inventory);
        inventory.setItem(10, icon(Material.REDSTONE, "&c-1 godzina", List.of(), "hour-minus"));
        inventory.setItem(12, icon(Material.CLOCK, "&6" + hourLabel(), List.of("&7Strefa: Europe/Warsaw", "&aLPM godzinę &8/ &ePPM minutę"), "hour-info"));
        inventory.setItem(14, icon(Material.EMERALD, "&a+1 godzina", List.of(), "hour-plus"));
        inventory.setItem(16, icon(Material.GOLD_NUGGET, "&e+1 minuta", List.of("&cPPM: -1 minuta"), "minute-plus"));
        inventory.setItem(22, icon(Material.ARROW, "&7Powrót", List.of(), "back"));
        player.openInventory(inventory);
        Effects.playGui(plugin, player);
    }

    public void openAppearance(Player player) {
        GuiHolder holder = new GuiHolder("appearance");
        Inventory inventory = Bukkit.createInventory(holder, 27, Text.parse(plugin.getConfig().getString("gui.appearance-title", "&6Sposób pojawienia")));
        holder.inventory(inventory);
        fill(inventory);
        inventory.setItem(11, icon(Material.ENDER_PEARL, "&aSPAWN", List.of("&7Pojawia się od razu na spawnie."), "appearance-SPAWN"));
        inventory.setItem(15, icon(Material.OAK_BOAT, "&bBARKA", List.of("&7Przypływa od startu do końca trasy."), "appearance-BOAT"));
        inventory.setItem(22, icon(Material.ARROW, "&7Powrót", List.of(), "back"));
        player.openInventory(inventory);
        Effects.playGui(plugin, player);
    }

    public void openCrate(Player player, PlacedChest chest) {
        plugin.chests().markOpening(player.getUniqueId(), true);
        cratePaid.put(player.getUniqueId(), false);
        GuiHolder holder = new GuiHolder("crate");
        if (chest != null) {
            holder.put("chest", chest.interactionId().toString());
        }
        Inventory inventory = Bukkit.createInventory(holder, 27, Text.parse(plugin.getConfig().getString("gui.crate-title", "&6Skrzynka Papieża")));
        holder.inventory(inventory);
        ItemStack pane = named(Material.BLACK_STAINED_GLASS_PANE, "&7", List.of(), "fill");
        for (int slot = 0; slot < 27; slot++) {
            inventory.setItem(slot, pane);
        }
        inventory.setItem(13, plugin.items().key(1));
        player.openInventory(inventory);
        List<ChestManager.Reward> rewards = plugin.chests().rewards();
        ChestManager.Reward won = plugin.chests().rollReward();
        holder.put("reward-material", won.material().name());
        holder.put("reward-amount", String.valueOf(won.amount()));
        holder.put("reward-name", won.name() == null ? "" : won.name());
        final int[] tick = {0};
        BukkitTask task = Bukkit.getScheduler().runTaskTimer(plugin, () -> {
            if (!player.isOnline() || player.getOpenInventory().getTopInventory().getHolder() != holder) {
                finishCrate(player, holder, true);
                return;
            }
            tick[0]++;
            if (!rewards.isEmpty()) {
                ChestManager.Reward show = tick[0] >= 42 ? won : rewards.get(tick[0] % rewards.size());
                inventory.setItem(13, rewardItem(show, tick[0] >= 42));
            }
            if (tick[0] == 42) {
                Effects.playSound(plugin, player.getLocation(), "sounds.chest-reward");
                Effects.spawn(plugin, player.getLocation(), "particles.chest-open");
            }
            if (tick[0] >= 48) {
                finishCrate(player, holder, false);
            }
        }, 2L, 2L);
        crateTasks.put(player.getUniqueId(), task);
    }

    public void handle(Player player, GuiHolder holder, ItemStack clicked, ClickType click) {
        if (clicked == null || !clicked.hasItemMeta()) {
            return;
        }
        String action = clicked.getItemMeta().getPersistentDataContainer().get(plugin.guiActionKey(), org.bukkit.persistence.PersistentDataType.STRING);
        if (action == null || "fill".equals(action) || "status".equals(action) || "hour-info".equals(action)) {
            return;
        }
        Effects.playGui(plugin, player);
        switch (action) {
            case "close" -> player.closeInventory();
            case "back" -> openMain(player);
            case "set-spawn" -> {
                plugin.data().spawn(player.getLocation());
                plugin.messages().send(player, "spawn-set");
            }
            case "set-boat-start" -> {
                plugin.data().boatStart(player.getLocation());
                plugin.messages().send(player, "boat-start-set");
            }
            case "set-boat-end" -> {
                plugin.data().boatEnd(player.getLocation());
                plugin.messages().send(player, "boat-end-set");
            }
            case "set-key-location" -> {
                plugin.data().keyDrop(player.getLocation());
                plugin.messages().send(player, "key-location-set");
            }
            case "appearance" -> openAppearance(player);
            case "hour" -> openHour(player);
            case "chances" -> openChances(player);
            case "messages" -> openMessages(player);
            case "music" -> openMusic(player);
            case "effects" -> openEffects(player);
            case "toggle-event" -> {
                plugin.getConfig().set("event.enabled", !plugin.getConfig().getBoolean("event.enabled", true));
                plugin.saveConfig();
                openMain(player);
            }
            case "toggle-throw" -> {
                plugin.getConfig().set("keys.throwing-enabled", !plugin.getConfig().getBoolean("keys.throwing-enabled", true));
                plugin.saveConfig();
                openMain(player);
            }
            case "test-event" -> {
                player.closeInventory();
                if (!plugin.events().start(false)) {
                    plugin.messages().send(player, "already-running");
                }
            }
            case "test-key" -> {
                player.closeInventory();
                plugin.events().testKeyThrow();
                plugin.messages().send(player, "test-key");
            }
            case "test-disappear" -> {
                player.closeInventory();
                plugin.events().testDisappear();
                plugin.messages().send(player, "test-disappear");
            }
            case "give-key" -> {
                player.getInventory().addItem(plugin.items().key(1));
                plugin.messages().send(player, "given-key");
            }
            case "give-chest" -> {
                player.getInventory().addItem(plugin.items().chest(1));
                plugin.messages().send(player, "given-chest");
            }
            case "appearance-SPAWN", "appearance-BOAT" -> {
                plugin.getConfig().set("event.appearance", action.substring("appearance-".length()));
                plugin.saveConfig();
                openMain(player);
            }
            case "hour-plus" -> shiftTime(player, click.isRightClick() ? 0 : 1, click.isRightClick() ? 1 : 0);
            case "hour-minus" -> shiftTime(player, click.isRightClick() ? 0 : -1, click.isRightClick() ? -1 : 0);
            case "minute-plus" -> shiftTime(player, 0, click.isRightClick() ? -1 : 1);
            case "toggle-disappear-sound" -> {
                plugin.getConfig().set("sounds.disappear.enabled", !plugin.getConfig().getBoolean("sounds.disappear.enabled", true));
                plugin.saveConfig();
                openMusic(player);
            }
            case "play-disappear" -> Effects.playSound(plugin, player.getLocation(), "sounds.disappear");
            case "edit-disappear-sound" -> plugin.prompts().request(player, ChatPrompt.Type.SOUND_DISAPPEAR);
            case "edit-throw-one" -> plugin.prompts().request(player, ChatPrompt.Type.MESSAGE_THROW_ONE);
            case "edit-throw-done" -> plugin.prompts().request(player, ChatPrompt.Type.MESSAGE_THROW_DONE);
            case "edit-actionbar" -> plugin.prompts().request(player, ChatPrompt.Type.MESSAGE_ACTIONBAR);
            case "toggle-throw-particle" -> togglePath(player, "particles.throw.enabled", this::openEffects);
            case "toggle-chest-particle" -> togglePath(player, "particles.chest-open.enabled", this::openEffects);
            case "toggle-disappear-particle" -> togglePath(player, "particles.disappear.enabled", this::openEffects);
            case "toggle-key-glow" -> togglePath(player, "items.key.glow", this::openEffects);
            default -> {
                if (action.startsWith("chance-")) {
                    int amount = Integer.parseInt(action.substring("chance-".length()));
                    int current = plugin.getConfig().getInt("keys.chances." + amount, 10);
                    int next = click.isRightClick() ? Math.max(0, current - 5) : Math.min(100, current + 5);
                    if (amount == 4) {
                        next = Math.max(0, Math.min(next, 20));
                    }
                    plugin.getConfig().set("keys.chances." + amount, next);
                    plugin.saveConfig();
                    openChances(player);
                }
            }
        }
    }

    public void onCrateClose(Player player, GuiHolder holder) {
        finishCrate(player, holder, true);
    }

    private void finishCrate(Player player, GuiHolder holder, boolean closing) {
        BukkitTask task = crateTasks.remove(player.getUniqueId());
        if (task != null) {
            task.cancel();
        }
        if (Boolean.TRUE.equals(cratePaid.put(player.getUniqueId(), true))) {
            plugin.chests().markOpening(player.getUniqueId(), false);
            return;
        }
        Material material = Material.GOLD_INGOT;
        try {
            material = Material.valueOf(holder.get("reward-material") == null ? "GOLD_INGOT" : holder.get("reward-material"));
        } catch (IllegalArgumentException ignored) {
            // fallback
        }
        int amount = 1;
        try {
            amount = Integer.parseInt(holder.get("reward-amount") == null ? "1" : holder.get("reward-amount"));
        } catch (NumberFormatException ignored) {
            // fallback
        }
        ChestManager.Reward reward = new ChestManager.Reward(material, amount, 1, holder.get("reward-name"), List.of());
        ItemStack prize = rewardItem(reward, true);
        Map<Integer, ItemStack> leftover = player.getInventory().addItem(prize);
        leftover.values().forEach(stack -> player.getWorld().dropItemNaturally(player.getLocation(), stack));
        plugin.messages().send(player, "reward-won", Map.of(
                "item", reward.name() == null || reward.name().isBlank() ? material.name() : Text.plain(Text.parse(reward.name())),
                "amount", String.valueOf(amount)
        ));
        plugin.chests().markOpening(player.getUniqueId(), false);
        if (!closing && player.isOnline()) {
            player.closeInventory();
        }
    }

    private void shiftTime(Player player, int hours, int minutes) {
        int hour = Math.floorMod(plugin.getConfig().getInt("event.hour", 21) + hours, 24);
        int minute = Math.floorMod(plugin.getConfig().getInt("event.minute", 37) + minutes, 60);
        plugin.getConfig().set("event.hour", hour);
        plugin.getConfig().set("event.minute", minute);
        plugin.saveConfig();
        openHour(player);
    }

    private void togglePath(Player player, String path, java.util.function.Consumer<Player> reopen) {
        plugin.getConfig().set(path, !plugin.getConfig().getBoolean(path, true));
        plugin.saveConfig();
        reopen.accept(player);
    }

    private ItemStack toggle(String path, String name, String action) {
        boolean on = plugin.getConfig().getBoolean(path, true);
        return icon(on ? Material.LIME_DYE : Material.GRAY_DYE, name + (on ? " &aON" : " &cOFF"), List.of("&eKliknij, aby przełączyć."), action);
    }

    private void fill(Inventory inventory) {
        ItemStack pane = named(material(plugin.getConfig().getString("gui.fill-material", "BLACK_STAINED_GLASS_PANE"), Material.BLACK_STAINED_GLASS_PANE), "&7", List.of(), "fill");
        for (int slot = 0; slot < inventory.getSize(); slot++) {
            if (inventory.getItem(slot) == null) {
                inventory.setItem(slot, pane);
            }
        }
    }

    private ItemStack icon(Material material, String name, List<String> lore, String action) {
        return named(material, name, lore, action);
    }

    private ItemStack named(Material material, String name, List<String> lore, String action) {
        ItemStack item = new ItemStack(material);
        item.editMeta(meta -> {
            meta.displayName(Text.itemName(name));
            meta.lore(Text.parseLines(lore, Map.of()));
            meta.getPersistentDataContainer().set(plugin.guiActionKey(), org.bukkit.persistence.PersistentDataType.STRING, action);
        });
        return item;
    }

    private ItemStack rewardItem(ChestManager.Reward reward, boolean finalItem) {
        ItemStack item = new ItemStack(reward.material(), Math.max(1, reward.amount()));
        item.editMeta(meta -> {
            if (reward.name() != null && !reward.name().isBlank()) {
                meta.displayName(Text.itemName(reward.name()));
            }
            List<String> lore = new ArrayList<>(reward.lore() == null ? List.of() : reward.lore());
            if (finalItem) {
                lore.add("&aOdbierz nagrodę!");
            }
            meta.lore(Text.parseLines(lore, Map.of()));
        });
        return item;
    }

    private List<String> chancesLore() {
        List<String> lore = new ArrayList<>();
        for (int i = 1; i <= 4; i++) {
            lore.add("&e" + i + "&7: &f" + plugin.getConfig().getInt("keys.chances." + i, 0) + "%");
        }
        lore.add("&84 klucze są najrzadsze.");
        return lore;
    }

    private List<String> statusLore() {
        return List.of(
                "&7Faza: &f" + plugin.events().phase().name(),
                "&7Klucze: &f" + plugin.data().thrown() + "/" + plugin.data().planned(),
                "&7Godzina: &f" + hourLabel() + " Europe/Warsaw",
                "&7Następny: &f" + WarsawTime.nextStartLabel(plugin)
        );
    }

    private String appearance() {
        return plugin.getConfig().getString("event.appearance", "BOAT").toUpperCase(Locale.ROOT);
    }

    private String hourLabel() {
        return String.format(Locale.ROOT, "%02d:%02d", plugin.getConfig().getInt("event.hour", 21), plugin.getConfig().getInt("event.minute", 37));
    }

    private static Material material(String raw, Material fallback) {
        try {
            return Material.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (RuntimeException exception) {
            return fallback;
        }
    }
}

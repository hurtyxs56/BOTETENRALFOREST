package pl.eternalforest.lowca.gui;

import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.format.TextDecoration;
import org.bukkit.Bukkit;
import org.bukkit.Material;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.entity.Player;
import org.bukkit.event.inventory.ClickType;
import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.meta.ItemMeta;
import org.bukkit.inventory.meta.SkullMeta;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.duel.DuelKit;
import pl.eternalforest.lowca.duel.KitService;
import pl.eternalforest.lowca.utils.ItemActions;
import pl.eternalforest.lowca.utils.Money;
import pl.eternalforest.lowca.utils.Perms;
import pl.eternalforest.lowca.utils.Sounds;
import pl.eternalforest.lowca.utils.Text;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class GuiManager {
    private final LowcaPlugin plugin;
    private final ItemActions actions;

    public GuiManager(LowcaPlugin plugin) {
        this.plugin = plugin;
        this.actions = plugin.itemActions();
    }

    public void openHunter(Player player) {
        if (!Perms.canUseMenu(player)) {
            plugin.messages().send(player, "menu-no-permission");
            return;
        }
        ConfigurationSection gui = plugin.getConfig().getConfigurationSection("gui.hunter");
        int size = Math.max(9, gui == null ? 27 : gui.getInt("size", 27));
        GuiHolder holder = new GuiHolder("hunter");
        Inventory inventory = Bukkit.createInventory(holder, size, title("gui.hunter.title", "&6🏹 ŁOWCA"));
        holder.inventory(inventory);
        fill(inventory, gui == null ? "BLACK_STAINED_GLASS_PANE" : gui.getString("fill-material", "BLACK_STAINED_GLASS_PANE"),
                gui == null ? "&7" : gui.getString("fill-name", "&7"));
        Map<String, String> vars = hunterVars(player);
        ConfigurationSection items = gui == null ? null : gui.getConfigurationSection("items");
        if (items != null) {
            for (String key : items.getKeys(false)) {
                ConfigurationSection item = items.getConfigurationSection(key);
                if (item == null) {
                    continue;
                }
                int slot = item.getInt("slot", 0);
                if (slot < 0 || slot >= size) {
                    continue;
                }
                inventory.setItem(slot, named(
                        material(item.getString("material", "STONE")),
                        item.getString("name", key),
                        item.getStringList("lore"),
                        vars,
                        item.getString("action", key),
                        null
                ));
            }
        }
        player.openInventory(inventory);
        Sounds.play(plugin, player, "menu-open");
    }

    public void openDuelPlayers(Player player, int page) {
        openPlayerPicker(player, "duel-players", "gui.duel-players.title", "&b⚔️ DUELE", page, "duel-pick");
    }

    public void openBountyPlayers(Player player, int page) {
        openPlayerPicker(player, "bounty-players", "gui.bounty-players.title", "&6💰 BOUNTY", page, "bounty-pick");
    }

    public void openDuelStake(Player player, UUID targetId) {
        openDuelStake(player, targetId, plugin.getConfig().getDouble("duel.default-stake", 1000),
                plugin.kits().preferred(player.getUniqueId()));
    }

    public void openDuelStake(Player player, UUID targetId, double stake, DuelKit kit) {
        Player target = Bukkit.getPlayer(targetId);
        if (target == null) {
            plugin.messages().send(player, "duel-offline", Map.of("player", targetId.toString()));
            return;
        }
        openAmountEditor(player, "duel-stake", "gui.duel-stake.title", "&b⚔️ DUELE", target, stake,
                plugin.getConfig().getDouble("duel.stake-step-small", 100),
                plugin.getConfig().getDouble("duel.stake-step-large", 1000),
                kit);
    }

    public void openBountyAmount(Player player, UUID targetId) {
        org.bukkit.OfflinePlayer target = Bukkit.getOfflinePlayer(targetId);
        double amount = plugin.getConfig().getDouble("bounty.default-amount", 5000);
        openAmountEditor(player, "bounty-amount", "gui.bounty-amount.title", "&6💰 BOUNTY", target, amount,
                plugin.getConfig().getDouble("bounty.amount-step-small", 1000),
                plugin.getConfig().getDouble("bounty.amount-step-large", 5000),
                DuelKit.DIAMOND);
    }

    public void openKits(Player player) {
        GuiHolder holder = new GuiHolder("kits");
        Inventory inventory = Bukkit.createInventory(holder, 27, title("gui.kits.title", "&d⚔ ZESTAWY DO WALKI"));
        holder.inventory(inventory);
        fill(inventory, "BLACK_STAINED_GLASS_PANE", "&7");
        DuelKit preferred = plugin.kits().preferred(player.getUniqueId());
        boolean admin = Perms.has(player, Perms.ADMIN);
        inventory.setItem(11, kitMenuItem(DuelKit.DIAMOND, preferred == DuelKit.DIAMOND, admin));
        inventory.setItem(15, kitMenuItem(DuelKit.NETHERITE, preferred == DuelKit.NETHERITE, admin));
        inventory.setItem(22, named(Material.BARRIER, "&c❌ Wróć", List.of("&7Wróć do Menu Łowcy."), Map.of(), "back", null));
        player.openInventory(inventory);
        Sounds.play(plugin, player, "menu-open");
    }

    public void openKitEditor(Player player, DuelKit kit) {
        if (!Perms.has(player, Perms.ADMIN)) {
            plugin.messages().send(player, "no-permission");
            return;
        }
        KitService.KitContents contents = plugin.kits().get(kit);
        GuiHolder holder = new GuiHolder("kit-editor")
                .put("kit", kit.name())
                .put("extra", String.valueOf(contents.extra()));
        Inventory inventory = Bukkit.createInventory(holder, 54, title("gui.kit-editor.title", "&d⚔ EDYCJA ZESTAWU")
                .append(Text.parse(" &8— &f" + contents.name())));
        holder.inventory(inventory);
        for (int slot = KitService.EDITOR_CONTROL_START; slot < 54; slot++) {
            inventory.setItem(slot, named(Material.GRAY_STAINED_GLASS_PANE, "&7", List.of(), Map.of(), "noop", null));
        }
        plugin.kits().fillEditor(inventory, kit);
        inventory.setItem(45, named(Material.ANVIL, "&a✔ Zapisz zestaw",
                List.of("&7Zapisuje itemy i dopłatę do config.yml."), Map.of(), "kit-save", null));
        inventory.setItem(46, named(Material.RED_CONCRETE, "&c- 1 000$", List.of("&7Zmniejsz dopłatę za zestaw."), Map.of(),
                "kit-extra", "-1000"));
        inventory.setItem(47, extraDisplay(contents.extra()));
        inventory.setItem(48, named(Material.LIME_CONCRETE, "&a+ 1 000$", List.of("&7Zwiększ dopłatę za zestaw."), Map.of(),
                "kit-extra", "1000"));
        inventory.setItem(49, named(Material.GREEN_CONCRETE, "&a+ 5 000$", List.of("&7Zwiększ dopłatę za zestaw."), Map.of(),
                "kit-extra", "5000"));
        inventory.setItem(50, named(Material.PAPER, "&eSloty zestawu", List.of(
                "&70–8 &8— &7hotbar",
                "&79–35 &8— &7ekwipunek",
                "&736 &8— &7hełm",
                "&737 &8— &7klata",
                "&738 &8— &7spodnie",
                "&739 &8— &7buty",
                "&740 &8— &7druga ręka"
        ), Map.of(), "noop", null));
        inventory.setItem(53, named(Material.BARRIER, "&c❌ Wróć", List.of("&7Zapisuje i wraca do zestawów."), Map.of(),
                "kit-back", null));
        player.openInventory(inventory);
        Sounds.play(plugin, player, "menu-open");
    }

    public void saveKitEditor(Player player, GuiHolder holder, boolean reopenKits) {
        DuelKit kit = DuelKit.from(holder.get("kit"));
        Inventory inventory = holder.getInventory();
        if (inventory == null) {
            return;
        }
        holder.put("saved", "1");
        plugin.kits().saveFromEditor(kit, inventory, holder.number("extra", 0));
        plugin.messages().send(player, "kit-saved", Map.of("kit", kit.displayName(plugin)));
        if (reopenKits) {
            openKits(player);
        }
    }

    public boolean isKitEditorSaved(GuiHolder holder) {
        return "1".equals(holder.get("saved"));
    }

    public void handle(Player player, GuiHolder holder, ItemStack item) {
        handle(player, holder, item, ClickType.LEFT);
    }

    public void handle(Player player, GuiHolder holder, ItemStack item, ClickType click) {
        String action = actions.action(item);
        if (action == null || "noop".equals(action)) {
            return;
        }
        Sounds.play(plugin, player, "click");
        switch (action) {
            case "duels" -> {
                if (!Perms.has(player, Perms.DUEL)) {
                    plugin.messages().send(player, "no-permission");
                    return;
                }
                openDuelPlayers(player, 0);
            }
            case "bounty" -> {
                if (!Perms.has(player, Perms.BOUNTY)) {
                    plugin.messages().send(player, "no-permission");
                    return;
                }
                openBountyPlayers(player, 0);
            }
            case "kits" -> openKits(player);
            case "close" -> player.closeInventory();
            case "back" -> openHunter(player);
            case "page" -> {
                int page = parseInt(actions.data(item), 0);
                if ("duel-players".equals(holder.id())) {
                    openDuelPlayers(player, page);
                } else {
                    openBountyPlayers(player, page);
                }
            }
            case "duel-pick" -> {
                UUID target = parseUuid(actions.data(item));
                if (target != null) {
                    openDuelStake(player, target);
                }
            }
            case "bounty-pick" -> {
                UUID target = parseUuid(actions.data(item));
                if (target != null) {
                    openBountyAmount(player, target);
                }
            }
            case "adjust" -> adjust(player, holder, actions.data(item));
            case "duel-kit" -> {
                UUID target = holder.uuid("target");
                DuelKit kit = DuelKit.from(actions.data(item));
                plugin.kits().prefer(player.getUniqueId(), kit);
                if (target != null) {
                    openDuelStake(player, target, holder.number("amount", plugin.getConfig().getDouble("duel.default-stake", 1000)), kit);
                }
            }
            case "duel-send" -> sendDuel(player, holder);
            case "bounty-send" -> sendBounty(player, holder);
            case "kit-click" -> {
                DuelKit kit = DuelKit.from(actions.data(item));
                if (click.isRightClick() && Perms.has(player, Perms.ADMIN)) {
                    openKitEditor(player, kit);
                    return;
                }
                plugin.kits().prefer(player.getUniqueId(), kit);
                plugin.messages().send(player, "kit-selected", Map.of("kit", kit.displayName(plugin)));
                openKits(player);
            }
            case "kit-edit" -> {
                if (!Perms.has(player, Perms.ADMIN)) {
                    plugin.messages().send(player, "no-permission");
                    return;
                }
                openKitEditor(player, DuelKit.from(actions.data(item)));
            }
            case "kit-save" -> saveKitEditor(player, holder, true);
            case "kit-back" -> saveKitEditor(player, holder, true);
            case "kit-extra" -> adjustKitExtra(holder, actions.data(item));
            default -> {
            }
        }
    }

    private void adjust(Player player, GuiHolder holder, String deltaRaw) {
        UUID target = holder.uuid("target");
        if (target == null) {
            return;
        }
        double current = holder.number("amount", 0);
        double delta = 0;
        try {
            delta = Double.parseDouble(deltaRaw);
        } catch (NumberFormatException ignored) {
            return;
        }
        DuelKit kit = DuelKit.from(holder.get("kit"));
        double next = Math.max(0, Money.round(current + delta));
        if ("duel-stake".equals(holder.id())) {
            openDuelStake(player, target, next, kit);
        } else {
            openAmountEditor(player, "bounty-amount", "gui.bounty-amount.title", "&6💰 BOUNTY",
                    Bukkit.getOfflinePlayer(target), next,
                    plugin.getConfig().getDouble("bounty.amount-step-small", 1000),
                    plugin.getConfig().getDouble("bounty.amount-step-large", 5000),
                    DuelKit.DIAMOND);
        }
    }

    private void sendDuel(Player player, GuiHolder holder) {
        UUID targetId = holder.uuid("target");
        Player target = targetId == null ? null : Bukkit.getPlayer(targetId);
        if (target == null) {
            plugin.messages().send(player, "unknown-player", Map.of("player", "?"));
            return;
        }
        int cooldown = plugin.getConfig().getInt("duel.invite-cooldown-seconds", 8);
        if (!plugin.cooldowns().ready(player.getUniqueId(), "duel", cooldown)) {
            plugin.messages().send(player, "cooldown", Map.of("seconds",
                    String.valueOf(plugin.cooldowns().remainingSeconds(player.getUniqueId(), "duel"))));
            return;
        }
        player.closeInventory();
        DuelKit kit = DuelKit.from(holder.get("kit"));
        plugin.duels().invite(player, target, holder.number("amount", plugin.getConfig().getDouble("duel.default-stake", 1000)), kit);
    }

    private void sendBounty(Player player, GuiHolder holder) {
        UUID targetId = holder.uuid("target");
        if (targetId == null) {
            return;
        }
        int cooldown = plugin.getConfig().getInt("bounty.cooldown-seconds", 5);
        if (!plugin.cooldowns().ready(player.getUniqueId(), "bounty", cooldown)) {
            plugin.messages().send(player, "cooldown", Map.of("seconds",
                    String.valueOf(plugin.cooldowns().remainingSeconds(player.getUniqueId(), "bounty"))));
            return;
        }
        player.closeInventory();
        plugin.bounties().place(player, Bukkit.getOfflinePlayer(targetId), holder.number("amount", 0), false);
    }

    private void openPlayerPicker(Player player, String id, String titlePath, String fallback, int page, String pickAction) {
        int size = plugin.getConfig().getInt("gui." + (id.equals("duel-players") ? "duel-players" : "bounty-players") + ".size", 54);
        size = Math.max(18, size);
        List<Player> players = Bukkit.getOnlinePlayers().stream()
                .map(Player.class::cast)
                .filter(other -> !other.getUniqueId().equals(player.getUniqueId()))
                .sorted(Comparator.comparing(Player::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
        int slots = size - 9;
        int maxPage = Math.max(0, (players.size() - 1) / Math.max(1, slots));
        page = Math.max(0, Math.min(page, maxPage));
        GuiHolder holder = new GuiHolder(id).put("page", String.valueOf(page));
        Inventory inventory = Bukkit.createInventory(holder, size, title(titlePath, fallback));
        holder.inventory(inventory);
        fill(inventory, "GRAY_STAINED_GLASS_PANE", "&7");
        int start = page * slots;
        for (int i = 0; i < slots && start + i < players.size(); i++) {
            Player other = players.get(start + i);
            ItemStack skull = new ItemStack(Material.PLAYER_HEAD);
            SkullMeta meta = (SkullMeta) skull.getItemMeta();
            if (meta != null) {
                meta.setOwningPlayer(other);
                meta.displayName(Text.parse("&e" + other.getName()).decoration(TextDecoration.ITALIC, false));
                List<Component> lore = new ArrayList<>();
                lore.add(Text.parse("&7Kliknij, aby wybrać").decoration(TextDecoration.ITALIC, false));
                if ("bounty-pick".equals(pickAction)) {
                    double total = plugin.bounties().activeTotal(other.getUniqueId());
                    lore.add(Text.parse("&7Aktualna pula: &f" + plugin.money(total)).decoration(TextDecoration.ITALIC, false));
                }
                meta.lore(lore);
                skull.setItemMeta(meta);
            }
            inventory.setItem(i, actions.tag(skull, pickAction, other.getUniqueId().toString()));
        }
        inventory.setItem(size - 6, named(Material.ARROW, "&e« Poprzednia", List.of(), Map.of(), "page", String.valueOf(page - 1)));
        inventory.setItem(size - 5, named(Material.BARRIER, "&c❌ Zamknij", List.of("&7Wróć do Menu Łowcy."), Map.of(), "back", null));
        inventory.setItem(size - 4, named(Material.ARROW, "&eNastępna »", List.of(), Map.of(), "page", String.valueOf(page + 1)));
        player.openInventory(inventory);
    }

    private void openAmountEditor(Player player, String id, String titlePath, String fallback,
                                  org.bukkit.OfflinePlayer target, double amount, double small, double large, DuelKit kit) {
        DuelKit selected = kit == null ? DuelKit.DIAMOND : kit;
        GuiHolder holder = new GuiHolder(id)
                .put("target", target.getUniqueId())
                .put("amount", String.valueOf(Money.round(amount)))
                .put("kit", selected.name());
        Inventory inventory = Bukkit.createInventory(holder, 27, title(titlePath, fallback));
        holder.inventory(inventory);
        fill(inventory, "BLACK_STAINED_GLASS_PANE", "&7");
        String name = target.getName() == null ? "?" : target.getName();
        double extra = "duel-stake".equals(id) ? selected.extraCost(plugin) : 0;
        double total = Money.round(amount + extra);
        Map<String, String> vars = Map.of(
                "player", name,
                "amount", plugin.money(amount),
                "kit", selected.displayName(plugin),
                "extra", plugin.money(extra),
                "total", plugin.money(total)
        );
        inventory.setItem(10, named(Material.RED_CONCRETE, "&c- " + plugin.money(large), List.of(), vars, "adjust", String.valueOf(-large)));
        inventory.setItem(11, named(Material.ORANGE_CONCRETE, "&c- " + plugin.money(small), List.of(), vars, "adjust", String.valueOf(-small)));
        if ("duel-stake".equals(id)) {
            inventory.setItem(13, named(Material.PAPER, "&eCel: &f{player}",
                    List.of("&7Stawka: &f{amount}", "&7Zestaw: &f{kit}", "&7Do zapłaty: &f{total}"), vars, "noop", null));
        } else {
            inventory.setItem(13, named(Material.PAPER, "&eCel: &f{player}", List.of("&7Kwota: &f{amount}"), vars, "noop", null));
        }
        inventory.setItem(15, named(Material.LIME_CONCRETE, "&a+ " + plugin.money(small), List.of(), vars, "adjust", String.valueOf(small)));
        inventory.setItem(16, named(Material.GREEN_CONCRETE, "&a+ " + plugin.money(large), List.of(), vars, "adjust", String.valueOf(large)));
        if ("duel-stake".equals(id)) {
            inventory.setItem(20, kitChoiceItem(DuelKit.DIAMOND, selected == DuelKit.DIAMOND, vars));
            inventory.setItem(24, kitChoiceItem(DuelKit.NETHERITE, selected == DuelKit.NETHERITE, vars));
        }
        String sendAction = "duel-stake".equals(id) ? "duel-send" : "bounty-send";
        if ("duel-stake".equals(id)) {
            inventory.setItem(22, named(Material.EMERALD_BLOCK, "&a✔ Potwierdź",
                    List.of("&7Kwota: &f{total}", "&7Zestaw: &f{kit}"), vars, sendAction, null));
        } else {
            inventory.setItem(22, named(Material.EMERALD_BLOCK, "&a✔ Potwierdź", List.of("&7Kwota: &f{amount}"), vars, sendAction, null));
        }
        inventory.setItem(26, named(Material.BARRIER, "&c❌ Anuluj", List.of(), Map.of(), "back", null));
        player.openInventory(inventory);
    }

    private ItemStack kitMenuItem(DuelKit kit, boolean selected, boolean admin) {
        KitService.KitContents contents = plugin.kits().get(kit);
        List<String> lore = new ArrayList<>();
        lore.add("&7Zestaw do pojedynku: &f" + contents.name());
        if (contents.extra() > 0) {
            lore.add("&6Dopłata: &f" + plugin.money(contents.extra()));
        } else {
            lore.add("&aBez dopłaty");
        }
        lore.add("");
        lore.add("&eLPM &7— wybierz ten zestaw");
        if (admin) {
            lore.add("&cPPM &7— edytuj zawartość (OP)");
        }
        if (selected) {
            lore.add("");
            lore.add("&a✔ Aktualnie wybrany");
        }
        ItemStack item = named(contents.icon(), (selected ? "&a✔ " : "") + "&f" + contents.name(), lore, Map.of(), "kit-click", kit.name());
        ItemMeta meta = item.getItemMeta();
        if (meta != null && selected) {
            meta.setEnchantmentGlintOverride(true);
            item.setItemMeta(meta);
        }
        return item;
    }

    private ItemStack kitChoiceItem(DuelKit kit, boolean selected, Map<String, String> vars) {
        KitService.KitContents contents = plugin.kits().get(kit);
        List<String> lore = new ArrayList<>();
        lore.add("&7Zestaw: &f" + contents.name());
        if (contents.extra() > 0) {
            lore.add("&6Dopłata: &f" + plugin.money(contents.extra()));
        } else {
            lore.add("&aBez dopłaty");
        }
        return kitItem(contents.icon(), "&f" + contents.name(), lore, vars, selected, kit.name());
    }

    private ItemStack kitItem(Material material, String name, List<String> lore, boolean selected, String kitId) {
        return kitItem(material, name, lore, Map.of(), selected, kitId);
    }

    private ItemStack kitItem(Material material, String name, List<String> lore, Map<String, String> vars, boolean selected, String kitId) {
        ItemStack item = named(material, (selected ? "&a✔ " : "") + name, lore, vars, "duel-kit", kitId);
        ItemMeta meta = item.getItemMeta();
        if (meta != null && selected) {
            meta.setEnchantmentGlintOverride(true);
            item.setItemMeta(meta);
        }
        return item;
    }

    private ItemStack extraDisplay(double extra) {
        return named(Material.GOLD_INGOT, "&6Dopłata: &f" + plugin.money(extra),
                List.of("&7Kwota doliczana do stawki za ten zestaw.", "&7Zmień przyciskami po bokach."),
                Map.of(), "noop", null);
    }

    private void adjustKitExtra(GuiHolder holder, String deltaRaw) {
        double delta;
        try {
            delta = Double.parseDouble(deltaRaw);
        } catch (NumberFormatException exception) {
            return;
        }
        double next = Math.max(0, Money.round(holder.number("extra", 0) + delta));
        holder.put("extra", String.valueOf(next));
        Inventory inventory = holder.getInventory();
        if (inventory != null && inventory.getSize() > 47) {
            inventory.setItem(47, extraDisplay(next));
        }
    }

    private Map<String, String> hunterVars(Player player) {
        return Map.of("player", player.getName());
    }

    private void fill(Inventory inventory, String materialName, String name) {
        ItemStack pane = named(material(materialName), name, List.of(), Map.of(), "noop", null);
        for (int i = 0; i < inventory.getSize(); i++) {
            inventory.setItem(i, pane.clone());
        }
    }

    private ItemStack named(Material material, String name, List<String> lore, Map<String, String> vars, String action, String data) {
        ItemStack item = new ItemStack(material == null ? Material.STONE : material);
        ItemMeta meta = item.getItemMeta();
        if (meta != null) {
            meta.displayName(Text.parse(name, vars).decoration(TextDecoration.ITALIC, false));
            if (lore != null && !lore.isEmpty()) {
                meta.lore(Text.parseLines(lore, vars));
            }
            item.setItemMeta(meta);
        }
        return actions.tag(item, action, data);
    }

    private Component title(String path, String fallback) {
        return Text.parse(plugin.getConfig().getString(path, fallback));
    }

    private Material material(String name) {
        if (name == null) {
            return Material.STONE;
        }
        Material material = Material.matchMaterial(name);
        return material == null ? Material.STONE : material;
    }

    private UUID parseUuid(String raw) {
        try {
            return raw == null ? null : UUID.fromString(raw);
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    private int parseInt(String raw, int fallback) {
        try {
            return raw == null ? fallback : Integer.parseInt(raw);
        } catch (NumberFormatException exception) {
            return fallback;
        }
    }
}

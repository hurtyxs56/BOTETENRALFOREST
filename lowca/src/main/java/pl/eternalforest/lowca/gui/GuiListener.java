package pl.eternalforest.lowca.gui;

import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.inventory.InventoryAction;
import org.bukkit.event.inventory.InventoryClickEvent;
import org.bukkit.event.inventory.InventoryCloseEvent;
import org.bukkit.event.inventory.InventoryDragEvent;
import org.bukkit.inventory.Inventory;
import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.duel.KitService;

public final class GuiListener implements Listener {
    private final LowcaPlugin plugin;

    public GuiListener(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    @EventHandler
    public void onClick(InventoryClickEvent event) {
        if (!(event.getWhoClicked() instanceof Player player)) {
            return;
        }
        Inventory top = event.getView().getTopInventory();
        if (!(top.getHolder() instanceof GuiHolder holder)) {
            return;
        }
        if ("kit-editor".equals(holder.id())) {
            handleEditorClick(event, player, holder, top);
            return;
        }
        event.setCancelled(true);
        if (event.getClickedInventory() == null || event.getClickedInventory() != top) {
            return;
        }
        if (event.getCurrentItem() == null || event.getCurrentItem().getType().isAir()) {
            return;
        }
        plugin.guis().handle(player, holder, event.getCurrentItem(), event.getClick());
    }

    @EventHandler
    public void onDrag(InventoryDragEvent event) {
        if (!(event.getView().getTopInventory().getHolder() instanceof GuiHolder holder)) {
            return;
        }
        if ("kit-editor".equals(holder.id())) {
            int topSize = event.getView().getTopInventory().getSize();
            boolean hitsControl = event.getRawSlots().stream()
                    .anyMatch(slot -> slot < topSize && slot >= KitService.EDITOR_CONTROL_START);
            if (hitsControl) {
                event.setCancelled(true);
            }
            return;
        }
        event.setCancelled(true);
    }

    @EventHandler
    public void onClose(InventoryCloseEvent event) {
        if (!(event.getPlayer() instanceof Player player)) {
            return;
        }
        if (!(event.getInventory().getHolder() instanceof GuiHolder holder)) {
            return;
        }
        if (!"kit-editor".equals(holder.id()) || plugin.guis().isKitEditorSaved(holder)) {
            return;
        }
        plugin.guis().saveKitEditor(player, holder, false);
    }

    private void handleEditorClick(InventoryClickEvent event, Player player, GuiHolder holder, Inventory top) {
        int raw = event.getRawSlot();
        boolean topClick = raw >= 0 && raw < top.getSize();
        if (topClick && raw >= KitService.EDITOR_CONTROL_START) {
            event.setCancelled(true);
            if (event.getCurrentItem() != null && !event.getCurrentItem().getType().isAir()) {
                plugin.guis().handle(player, holder, event.getCurrentItem(), event.getClick());
            }
            return;
        }
        if (!topClick && event.getAction() == InventoryAction.MOVE_TO_OTHER_INVENTORY) {
            event.setCancelled(true);
            return;
        }
        if (event.getClick().isKeyboardClick() && topClick && raw >= KitService.EDITOR_CONTROL_START) {
            event.setCancelled(true);
        }
    }
}

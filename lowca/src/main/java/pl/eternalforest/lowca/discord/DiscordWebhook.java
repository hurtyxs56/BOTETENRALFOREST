package pl.eternalforest.lowca.discord;

import pl.eternalforest.lowca.LowcaPlugin;
import pl.eternalforest.lowca.receipts.Receipt;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.logging.Level;

public final class DiscordWebhook {
    private final LowcaPlugin plugin;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    public DiscordWebhook(LowcaPlugin plugin) {
        this.plugin = plugin;
    }

    public void sendReceipt(Receipt receipt) {
        if (!plugin.getConfig().getBoolean("discord.enabled", false)) {
            return;
        }
        String webhook = plugin.getConfig().getString("discord.webhook", "");
        if (webhook == null || webhook.isBlank() || "TUTAJ_WEBHOOK".equalsIgnoreCase(webhook)) {
            return;
        }
        String json = receipt.toDiscordJson(
                plugin.getConfig().getString("server.name", "ETERNAL FOREST"),
                plugin.getConfig().getString("discord.username", "ŁOWCA"),
                plugin.getConfig().getInt("discord.color", 13938487),
                plugin.getConfig().getString("discord.channel-name", "paragony")
        );
        HttpRequest request = HttpRequest.newBuilder(URI.create(webhook))
                .timeout(Duration.ofSeconds(12))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                .build();
        http.sendAsync(request, HttpResponse.BodyHandlers.ofString())
                .whenComplete((response, error) -> {
                    if (error != null) {
                        plugin.getLogger().log(Level.WARNING, "Nie udalo sie wyslac paragonu na Discord.", error);
                        return;
                    }
                    if (response.statusCode() < 200 || response.statusCode() >= 300) {
                        plugin.getLogger().warning("Discord webhook zwrocil kod " + response.statusCode() + ".");
                    }
                });
    }
}

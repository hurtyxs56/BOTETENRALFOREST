package pl.eternalforest.lowca.receipts;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;

public record Receipt(
        long number,
        UUID playerId,
        String playerName,
        String service,
        int quantity,
        double unitPrice,
        double total,
        String paymentMethod,
        long createdAt
) {
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd.MM.yyyy", Locale.forLanguageTag("pl-PL"));
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm:ss", Locale.forLanguageTag("pl-PL"));

    public String formattedNumber() {
        return String.format(Locale.ROOT, "%06d", number);
    }

    public String date() {
        return Instant.ofEpochMilli(createdAt).atZone(ZoneId.systemDefault()).format(DATE);
    }

    public String time() {
        return Instant.ofEpochMilli(createdAt).atZone(ZoneId.systemDefault()).format(TIME);
    }

    public String toDiscordJson(String serverName, String username, int color, String channelName) {
        String desc = """
                ━━━━━━━━━━━━━━━━━━━━
                **%s**
                **PARAGON #%s**
                ━━━━━━━━━━━━━━━━━━━━
                👤 Klient:
                **%s**
                📅 Data:
                **%s**
                🕐 Godzina:
                **%s**
                ━━━━━━━━━━━━━━━━━━━━
                **ZAKUPIONE**
                %s × %d
                Cena: **%s**
                ━━━━━━━━━━━━━━━━━━━━
                💰 Razem:
                **%s**
                💳 Metoda:
                **%s**
                ━━━━━━━━━━━━━━━━━━━━
                Dziękujemy za skorzystanie
                z usług Łowcy!
                **%s**
                ━━━━━━━━━━━━━━━━━━━━
                """.formatted(
                escape(serverName),
                formattedNumber(),
                escape(playerName),
                date(),
                time(),
                escape(service),
                quantity,
                formatMoney(unitPrice * quantity),
                formatMoney(total),
                escape(paymentMethod),
                escape(serverName)
        ).trim();
        return """
                {
                  "username": %s,
                  "embeds": [{
                    "title": "PARAGON #%s",
                    "description": %s,
                    "color": %d,
                    "footer": { "text": %s },
                    "fields": [
                      { "name": "UUID", "value": %s, "inline": true },
                      { "name": "Usługa", "value": %s, "inline": true },
                      { "name": "Ilość", "value": "%d", "inline": true },
                      { "name": "Cena jedn.", "value": %s, "inline": true },
                      { "name": "Suma", "value": %s, "inline": true },
                      { "name": "Kanał", "value": %s, "inline": true }
                    ]
                  }]
                }
                """.formatted(
                quote(username),
                formattedNumber(),
                quote(desc),
                color,
                quote(serverName + " • paragon"),
                quote(playerId.toString()),
                quote(service),
                quantity,
                quote(formatMoney(unitPrice)),
                quote(formatMoney(total)),
                quote(channelName)
        );
    }

    private static String formatMoney(double amount) {
        return pl.eternalforest.lowca.utils.Money.format(amount);
    }

    private static String escape(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n");
    }

    private static String quote(String value) {
        return "\"" + escape(value) + "\"";
    }
}

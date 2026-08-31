package pl.eternalforest.lowca.utils;

import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;

public final class Money {
    private static final DecimalFormat FORMAT;

    static {
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(Locale.forLanguageTag("pl-PL"));
        symbols.setGroupingSeparator(' ');
        symbols.setDecimalSeparator(',');
        FORMAT = new DecimalFormat("#,##0.##", symbols);
        FORMAT.setGroupingUsed(true);
        FORMAT.setMaximumFractionDigits(2);
        FORMAT.setMinimumFractionDigits(0);
    }

    private Money() {
    }

    public static double round(double amount) {
        if (!Double.isFinite(amount)) {
            return 0.0;
        }
        return Math.round(amount * 100.0) / 100.0;
    }

    public static boolean isValid(double amount) {
        return Double.isFinite(amount) && amount > 0.0;
    }

    public static String format(double amount) {
        return format(amount, "$");
    }

    public static String format(double amount, String suffix) {
        synchronized (FORMAT) {
            return FORMAT.format(round(amount)) + (suffix == null ? "" : suffix);
        }
    }

    public static double parse(String raw) {
        if (raw == null) {
            throw new NumberFormatException("empty");
        }
        String cleaned = raw.trim()
                .replace("$", "")
                .replace(" ", "")
                .replace("\u00a0", "")
                .replace(",", ".");
        if (cleaned.endsWith("k") || cleaned.endsWith("K")) {
            return round(Double.parseDouble(cleaned.substring(0, cleaned.length() - 1)) * 1000.0);
        }
        return round(Double.parseDouble(cleaned));
    }
}

package pl.eternalforest.papiez.util;

import org.bukkit.configuration.ConfigurationSection;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

public final class WeightedRoll {
    private WeightedRoll() {
    }

    public static int keys(ConfigurationSection chances) {
        Map<Integer, Integer> weights = new LinkedHashMap<>();
        int total = 0;
        for (int amount = 1; amount <= 4; amount++) {
            int weight = chances == null ? defaultWeight(amount) : Math.max(0, chances.getInt(String.valueOf(amount), defaultWeight(amount)));
            weights.put(amount, weight);
            total += weight;
        }
        if (total <= 0) {
            return 1;
        }
        int roll = ThreadLocalRandom.current().nextInt(total);
        int cursor = 0;
        for (Map.Entry<Integer, Integer> entry : weights.entrySet()) {
            cursor += entry.getValue();
            if (roll < cursor) {
                return entry.getKey();
            }
        }
        return 1;
    }

    public static String keyWord(int amount) {
        if (amount == 1) {
            return "klucz";
        }
        if (amount >= 2 && amount <= 4) {
            return "klucze";
        }
        return "kluczy";
    }

    private static int defaultWeight(int amount) {
        return switch (amount) {
            case 1 -> 50;
            case 2 -> 30;
            case 3 -> 15;
            case 4 -> 5;
            default -> 0;
        };
    }
}

package pl.eternalforest.listener;

import com.google.gson.JsonObject;
import pl.eternalforest.EternalForestPlugin;
import pl.eternalforest.bridge.Payload;

import java.util.logging.Handler;
import java.util.logging.Level;
import java.util.logging.LogRecord;
import java.util.logging.Logger;

public final class ConsoleForward extends Handler {

    private final EternalForestPlugin plugin;
    private Logger attached;

    public ConsoleForward(EternalForestPlugin plugin) {
        this.plugin = plugin;
        setLevel(Level.INFO);
    }

    public void attach() {
        detach();
        attached = plugin.getServer().getLogger();
        attached.addHandler(this);
    }

    public void detach() {
        if (attached != null) {
            attached.removeHandler(this);
            attached = null;
        }
    }

    @Override
    public void publish(LogRecord record) {
        if (record == null || !isLoggable(record) || plugin.getBridge() == null || !plugin.getBridge().isOpen()) {
            return;
        }
        String message = record.getMessage();
        if (message == null || message.isBlank()) {
            return;
        }
        if (record.getParameters() != null && record.getParameters().length > 0) {
            try {
                message = java.text.MessageFormat.format(message, record.getParameters());
            } catch (IllegalArgumentException ignored) {
                // zostaw surowy szablon
            }
        }
        String line = "[" + record.getLevel().getName() + "] " + message;
        if (record.getThrown() != null) {
            line += " | " + record.getThrown();
        }
        if (line.length() > 2000) {
            line = line.substring(0, 2000);
        }
        JsonObject payload = new JsonObject();
        payload.addProperty("line", Payload.redact(line));
        plugin.getBridge().send("console", payload);
    }

    @Override
    public void flush() {
    }

    @Override
    public void close() {
        detach();
    }
}

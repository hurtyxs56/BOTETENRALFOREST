package pl.eternalforest.papiez.pack;

import com.sun.net.httpserver.HttpServer;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerJoinEvent;
import pl.eternalforest.papiez.PapiezPlugin;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.security.MessageDigest;
import java.util.Enumeration;
import java.util.HexFormat;
import java.util.jar.JarEntry;
import java.util.jar.JarFile;
import java.util.logging.Level;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

public final class ResourcePackService implements Listener {
    private final PapiezPlugin plugin;
    private HttpServer server;
    private byte[] zip;
    private byte[] sha1;
    private String sha1Hex = "";

    public ResourcePackService(PapiezPlugin plugin) {
        this.plugin = plugin;
    }

    public void enable() {
        try {
            extractDefaults();
            rebuildZip();
            startHttp();
        } catch (Exception exception) {
            plugin.getLogger().log(Level.SEVERE, "Nie udało się przygotować resource packa Papieża.", exception);
        }
    }

    public void reload() {
        disableHttp();
        enable();
    }

    public void disable() {
        disableHttp();
    }

    public void send(Player player) {
        if (!plugin.getConfig().getBoolean("resource-pack.send-on-join", true) || zip == null || sha1 == null) {
            return;
        }
        String url = resolveUrl();
        if (url == null || url.isBlank()) {
            return;
        }
        String prompt = plugin.getConfig().getString("resource-pack.prompt", "");
        boolean required = plugin.getConfig().getBoolean("resource-pack.required", false);
        player.setResourcePack(url, sha1, prompt == null ? "" : prompt, required);
    }

    @EventHandler
    public void onJoin(PlayerJoinEvent event) {
        plugin.getServer().getScheduler().runTaskLater(plugin, () -> send(event.getPlayer()), 40L);
    }

    public String sha1Hex() {
        return sha1Hex;
    }

    private void extractDefaults() throws IOException {
        Path dest = plugin.getDataFolder().toPath().resolve("resource-pack");
        Files.createDirectories(dest);
                try (JarFile jar = new JarFile(plugin.pluginFile())) {
            Enumeration<JarEntry> entries = jar.entries();
            while (entries.hasMoreElements()) {
                JarEntry entry = entries.nextElement();
                if (!entry.getName().startsWith("resourcepack/") || entry.isDirectory()) {
                    continue;
                }
                Path out = dest.resolve(entry.getName().substring("resourcepack/".length()));
                if (Files.exists(out)) {
                    continue;
                }
                Files.createDirectories(out.getParent());
                try (InputStream in = jar.getInputStream(entry)) {
                    Files.copy(in, out);
                }
            }
        }
    }

    private void rebuildZip() throws Exception {
        Path folder = plugin.getDataFolder().toPath().resolve("resource-pack");
        Path zipPath = plugin.getDataFolder().toPath().resolve("PapiezPack.zip");
        try (ZipOutputStream zos = new ZipOutputStream(Files.newOutputStream(zipPath))) {
            Files.walkFileTree(folder, new SimpleFileVisitor<>() {
                @Override
                public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) throws IOException {
                    String name = folder.relativize(file).toString().replace('\\', '/');
                    zos.putNextEntry(new ZipEntry(name));
                    Files.copy(file, zos);
                    zos.closeEntry();
                    return FileVisitResult.CONTINUE;
                }
            });
        }
        zip = Files.readAllBytes(zipPath);
        MessageDigest digest = MessageDigest.getInstance("SHA-1");
        sha1 = digest.digest(zip);
        sha1Hex = HexFormat.of().formatHex(sha1);
        plugin.getLogger().info("Resource pack Papieża: " + zip.length + " bajtów, SHA-1 " + sha1Hex);
    }

    private void startHttp() throws IOException {
        if (!plugin.getConfig().getBoolean("resource-pack.http-server.enabled", true)) {
            return;
        }
        if (plugin.getConfig().getString("resource-pack.url", "") != null
                && !plugin.getConfig().getString("resource-pack.url", "").isBlank()) {
            return;
        }
        int port = plugin.getConfig().getInt("resource-pack.http-server.port", 8765);
        server = HttpServer.create(new InetSocketAddress("0.0.0.0", port), 0);
        server.createContext("/papiez.zip", exchange -> {
            byte[] data = zip == null ? new byte[0] : zip;
            exchange.getResponseHeaders().add("Content-Type", "application/zip");
            exchange.sendResponseHeaders(200, data.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(data);
            }
        });
        server.start();
        plugin.getLogger().info("Resource pack HTTP: http://0.0.0.0:" + port + "/papiez.zip");
    }

    private void disableHttp() {
        if (server != null) {
            server.stop(0);
            server = null;
        }
    }

    private String resolveUrl() {
        String configured = plugin.getConfig().getString("resource-pack.url", "");
        if (configured != null && !configured.isBlank()) {
            return configured;
        }
        String host = plugin.getConfig().getString("resource-pack.public-host", "");
        if (host == null || host.isBlank()) {
            plugin.getLogger().warning("Ustaw resource-pack.public-host (IP/domena serwera), aby gracze pobrali pack.");
            return null;
        }
        int port = plugin.getConfig().getInt("resource-pack.http-server.port", 8765);
        return "http://" + host + ":" + port + "/papiez.zip";
    }
}

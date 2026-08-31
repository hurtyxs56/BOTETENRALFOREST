import type { IncomingMessage, Server as HttpServer } from "node:http";
import type { Duplex } from "node:stream";
import Fastify from "fastify";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { WebSocketServer } from "ws";
import { assertConfig, config } from "./config.js";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";
import { safeEqual } from "./lib/http.js";
import { authPlugin, csrfGuard } from "./middleware/auth.js";
import { bridge } from "./minecraft/bridge.js";
import { authRoutes } from "./routes/auth.js";
import { publicRoutes, linkRoutes } from "./routes/public.js";
import { playersAdminRoutes } from "./routes/players-admin.js";
import { serverAdminRoutes } from "./routes/server-admin.js";
import { moderationRoutes } from "./routes/moderation.js";
import { ticketsRoutes } from "./routes/tickets.js";
import { communityRoutes } from "./routes/community.js";
import { shopRoutes } from "./routes/shop.js";
import { adminMiscRoutes } from "./routes/admin-misc.js";
import { botBridgeRoutes } from "./routes/bot-bridge.js";
import { startSnapshotJob } from "./jobs/snapshots.js";
import { startGiveawayJob } from "./jobs/giveaways.js";
import { attachSocket } from "./ws/io.js";
import { confirmMinecraftLink, issueMinecraftCode } from "./minecraft/link.js";

(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function toJSON() {
  return this.toString();
};

function csrfExempt(url: string) {
  const path = url.split("?")[0] || "";
  return path === "/auth/discord/callback" || path === "/shop/webhook" || path === "/bridge";
}

function attachBridgeUpgrade(server: HttpServer) {
  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    const host = request.headers.host || "localhost";
    const url = new URL(request.url || "/", `http://${host}`);
    if (url.pathname !== "/bridge") return;
    const header = request.headers["x-bridge-secret"];
    const fromHeader = Array.isArray(header) ? header[0] : header;
    const secret = url.searchParams.get("secret") || fromHeader || "";
    if (!secret || !safeEqual(secret, config.bridgeSecret)) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      bridge.attach(ws);
    });
  });
}

async function main() {
  assertConfig();

  const app = Fastify({
    trustProxy: true,
    logger: {
      level: config.nodeEnv === "development" ? "info" : "warn",
      redact: {
        paths: [
          "req.headers.authorization",
          "req.headers.cookie",
          "req.headers['x-api-key']",
          "req.headers['x-bridge-secret']",
          "req.headers['x-webhook-secret']",
          "req.headers['x-csrf-token']"
        ],
        censor: "[REDACTED]"
      }
    }
  });

  await app.register(helmet, {
    global: true,
    contentSecurityPolicy: false
  });
  await app.register(cors, {
    origin: config.publicWebUrl,
    credentials: true
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    global: true,
    timeWindow: "1 minute",
    max: (req) => {
      const path = req.url.split("?")[0] || "";
      return path.startsWith("/auth") ? 10 : 200;
    }
  });

  await authPlugin(app);

  app.addHook("preHandler", async (req) => {
    if (csrfExempt(req.url)) return;
    csrfGuard(req);
  });

  app.setErrorHandler((err: unknown, req, reply) => {
    const error = err as { statusCode?: number; message?: string };
    const status = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
    const message = error.message || "Wewnętrzny błąd serwera";
    const publicMessage = status >= 500 ? "Wewnętrzny błąd serwera" : message;
    req.log.error({ err: { message, statusCode: status } });
    return reply.code(status).send({ error: publicMessage });
  });

  await app.register(authRoutes);
  await app.register(publicRoutes);
  await app.register(linkRoutes);
  await app.register(playersAdminRoutes);
  await app.register(serverAdminRoutes);
  await app.register(moderationRoutes);
  await app.register(ticketsRoutes);
  await app.register(communityRoutes);
  await app.register(shopRoutes);
  await app.register(adminMiscRoutes);
  await app.register(botBridgeRoutes);

  await app.ready();
  attachBridgeUpgrade(app.server);
  attachSocket(app.server, app);
  bridge.on("link", (payload) => {
    void confirmMinecraftLink(payload as Record<string, unknown>);
  });
  bridge.on("issueMcCode", (payload) => {
    issueMinecraftCode(payload as Record<string, unknown>);
  });
  startSnapshotJob();
  startGiveawayJob();

  await app.listen({ port: config.apiPort, host: "0.0.0.0" });
  app.log.info(`API nasłuchuje na :${config.apiPort}`);

  const shutdown = async () => {
    await app.close();
    await prisma.$disconnect();
    redis.disconnect();
    process.exit(0);
  };
  process.on("SIGINT", () => {
    void shutdown();
  });
  process.on("SIGTERM", () => {
    void shutdown();
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Nie udało się uruchomić API");
  process.exit(1);
});

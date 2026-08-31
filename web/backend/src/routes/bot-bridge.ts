/**
 * Most Discord <-> API dla bota Eternal Forest.
 *
 * Rejestracja w Fastify (gdy index.ts będzie gotowy):
 *   import { botBridgeRoutes } from "./routes/bot-bridge.js";
 *   await app.register(botBridgeRoutes);
 *
 * Nagłówki z bota (akcje w imieniu użytkownika Discord):
 *   Authorization: Bearer API_KEY
 *   X-API-KEY: API_KEY
 *   X-Discord-Id: <snowflake użytkownika z interaction.user.id>
 *
 * CSRF: nie jest wymagany — żądania z kluczem serwisowym omijają csrfGuard.
 *
 * UWAGA: middleware auth obecnie traktuje poprawny API_KEY jako użytkownika
 * serwisowego z rolą OWNER (service: "bot"). Endpointy poniżej i tak biorą
 * discordId z body / params, nie z roli OWNER.
 */
import type { FastifyInstance } from "fastify";
import { nanoid } from "nanoid";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { audit } from "../lib/audit.js";

function readDiscordId(req: { headers: Record<string, unknown>; body?: unknown }, fallback?: string) {
  const header = req.headers["x-discord-id"];
  if (typeof header === "string" && /^\d{5,32}$/.test(header)) return header;
  return fallback;
}

function validateNick(nick: string) {
  if (nick === "*") return true;
  return /^[A-Za-z0-9_]{3,16}$/.test(nick);
}

export async function botBridgeRoutes(app: FastifyInstance) {
  app.post("/link/discord", async (req, reply) => {
    requireAuth(req);
    const body = (req.body || {}) as { discordId?: string; nick?: string; code?: string };
    const discordId = readDiscordId(req, body.discordId);
    const nick = String(body.nick || "").trim();
    if (!discordId || !/^\d{5,32}$/.test(discordId)) {
      return reply.code(400).send({ error: "Nieprawidłowy discordId" });
    }
    if (!validateNick(nick)) {
      return reply.code(400).send({ error: "Nieprawidłowy nick Minecraft (3–16 znaków, litery, cyfry, _) albo * dla klucza weryfikacji" });
    }

    await prisma.linkCode.updateMany({
      where: { discordId, used: false },
      data: { used: true }
    });

    const requested = String(body.code || "")
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "");
    const code = /^EF-[A-Z0-9]{6}$/.test(requested) || /^[A-Z0-9]{5,8}$/.test(requested) ? requested : nanoid(5).toUpperCase();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await prisma.linkCode.create({
      data: { code, discordId, nick, expiresAt }
    });
    await audit({
      actorName: `discord:${discordId}`,
      action: "LINK_CODE_CREATE",
      target: nick,
      source: "DISCORD",
      metadata: { discordId }
    });
    return {
      code,
      expiresInMinutes: 15,
      instruction: `Wpisz na serwerze: /link ${code}`
    };
  });

  app.post("/link/unlink-discord", async (req, reply) => {
    requireAuth(req);
    const body = (req.body || {}) as { discordId?: string };
    const discordId = readDiscordId(req, body.discordId);
    if (!discordId || !/^\d{5,32}$/.test(discordId)) {
      return reply.code(400).send({ error: "Nieprawidłowy discordId" });
    }
    const result = await prisma.accountLink.deleteMany({ where: { discordId } });
    await audit({
      actorName: `discord:${discordId}`,
      action: "LINK_UNLINK",
      target: discordId,
      source: "DISCORD",
      metadata: { removed: result.count }
    });
    return { ok: true, unlinked: result.count > 0 };
  });

  app.get("/profile/discord/:discordId", async (req, reply) => {
    requireAuth(req);
    const discordId = String((req.params as { discordId: string }).discordId || "");
    if (!/^\d{5,32}$/.test(discordId)) {
      return reply.code(400).send({ error: "Nieprawidłowy discordId" });
    }

    const user = await prisma.user.findUnique({
      where: { discordId },
      include: { link: { include: { player: true } } }
    });
    const link =
      user?.link ||
      (await prisma.accountLink.findFirst({
        where: { discordId },
        include: { player: true, user: true }
      }));
    const player = link && "player" in link ? link.player : null;
    const pendingCode = await prisma.linkCode.findFirst({
      where: { discordId, used: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" }
    });

    return {
      discordId,
      user: user
        ? {
            id: user.id,
            discordId: user.discordId,
            discordName: user.discordName,
            role: user.role,
            createdAt: user.createdAt
          }
        : null,
      link: link
        ? {
            minecraftNick: link.minecraftNick,
            minecraftUuid: link.minecraftUuid,
            linkedAt: link.linkedAt
          }
        : null,
      player,
      pendingCode: pendingCode
        ? { code: pendingCode.code, nick: pendingCode.nick, expiresAt: pendingCode.expiresAt }
        : null
    };
  });
}

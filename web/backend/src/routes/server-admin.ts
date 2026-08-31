import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";
import { audit } from "../lib/audit.js";
import { bridge, sanitizeMinecraftCommand } from "../minecraft/bridge.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { asRecord, asString, auditSource, fail, parseTake, staffActorId } from "../lib/http.js";

export async function serverAdminRoutes(app: FastifyInstance) {
  app.get("/server/whitelist", { preHandler: requirePermission("minecraft.whitelist") }, async () => {
    const players = await prisma.minecraftPlayer.findMany({
      where: { whitelisted: true },
      orderBy: { nick: "asc" },
      select: { id: true, uuid: true, nick: true, rank: true, online: true, lastJoin: true }
    });
    return { players };
  });

  app.post("/server/whitelist", { preHandler: requirePermission("minecraft.whitelist") }, async (req) => {
    const user = req.authUser!;
    const nick = asString(asRecord(req.body).nick).trim();
    if (!nick || nick.length > 16) fail(400, "Nieprawidłowy nick");
    try {
      await bridge.run("whitelist", { nick, action: "add" });
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Most Minecraft nie odpowiada");
    }
    const existing = await prisma.minecraftPlayer.findFirst({
      where: { nick: { equals: nick, mode: "insensitive" } }
    });
    const player = existing
      ? await prisma.minecraftPlayer.update({ where: { id: existing.id }, data: { whitelisted: true } })
      : await prisma.minecraftPlayer.create({
          data: { uuid: `pending:${nick.toLowerCase()}`, nick, whitelisted: true }
        });
    const source = auditSource(user);
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "WHITELIST_ADD",
      target: nick,
      source
    });
    return { ok: true, player };
  });

  app.delete("/server/whitelist/:nick", { preHandler: requirePermission("minecraft.whitelist") }, async (req) => {
    const user = req.authUser!;
    const nick = (req.params as { nick: string }).nick.trim();
    if (!nick) fail(400, "Nieprawidłowy nick");
    try {
      await bridge.run("whitelist", { nick, action: "remove" });
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Most Minecraft nie odpowiada");
    }
    await prisma.minecraftPlayer.updateMany({
      where: { nick: { equals: nick, mode: "insensitive" } },
      data: { whitelisted: false }
    });
    const source = auditSource(user);
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "WHITELIST_REMOVE",
      target: nick,
      source
    });
    return { ok: true };
  });

  app.post("/server/command", { preHandler: requirePermission("minecraft.console") }, async (req) => {
    const user = req.authUser!;
    const raw = asString(asRecord(req.body).command);
    let command: string;
    try {
      command = sanitizeMinecraftCommand(raw);
    } catch (error) {
      fail(400, error instanceof Error ? error.message : "Nieprawidłowa komenda");
    }
    try {
      const result = await bridge.dispatchCommand(command);
      const source = auditSource(user);
      await audit({
        actorId: staffActorId(user),
        actorName: user.discordName,
        action: "MC_COMMAND",
        target: command,
        source
      });
      return { ok: true, result };
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Most Minecraft nie odpowiada");
    }
  });

  app.get("/server/console", { preHandler: requirePermission("minecraft.console") }, async (req) => {
    const take = parseTake((req.query as { take?: string }).take, 200, 500);
    const logs = await prisma.consoleLog.findMany({
      orderBy: { createdAt: "desc" },
      take
    });
    return { logs: logs.reverse() };
  });

  app.get("/chat", async (req) => {
    const take = parseTake((req.query as { take?: string }).take, 100, 200);
    const messages = await prisma.chatMessage.findMany({
      orderBy: { createdAt: "desc" },
      take
    });
    return { messages: messages.reverse() };
  });

  app.post("/chat", async (req) => {
    const user = requireAuth(req);
    const content = asString(asRecord(req.body).content).trim().slice(0, 500);
    if (!content) fail(400, "Wiadomość nie może być pusta");
    const link = user.service
      ? null
      : await prisma.accountLink.findUnique({ where: { userId: user.id }, include: { player: true } });
    const nick = link?.minecraftNick || user.discordName;
    const rank = link?.player?.rank || "GRACZ";
    try {
      bridge.send("chat", { nick, content, rank, source: "WEB", uuid: link?.minecraftUuid || null });
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Serwer Minecraft jest offline");
    }
    const message = await prisma.chatMessage.create({
      data: {
        playerId: link?.playerId,
        nick,
        rank,
        content,
        source: "WEB"
      }
    });
    return { ok: true, message };
  });

  app.post("/server/broadcast", { preHandler: requirePermission("minecraft.console") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const message = asString(body.message || body.content).trim().slice(0, 500);
    if (!message) fail(400, "Treść ogłoszenia nie może być pusta");
    try {
      bridge.send("broadcast", { message, nick: user.discordName });
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Serwer Minecraft jest offline");
    }
    const source = auditSource(user);
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "SERVER_BROADCAST",
      reason: message,
      source
    });
    return { ok: true };
  });
}

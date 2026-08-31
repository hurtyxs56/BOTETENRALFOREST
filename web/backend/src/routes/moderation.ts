import type { FastifyInstance } from "fastify";
import type { PunishmentType } from "@prisma/client";
import { AUTOMOD_DEFAULTS } from "@eternal-forest/shared";
import { prisma } from "../lib/prisma.js";
import { audit } from "../lib/audit.js";
import { bridge } from "../minecraft/bridge.js";
import { requirePermission, requireStaff } from "../middleware/auth.js";
import { asRecord, asString, auditSource, fail, parseSkip, parseTake, staffActorId } from "../lib/http.js";

async function findPlayerByNick(nick: string) {
  return prisma.minecraftPlayer.findFirst({
    where: { nick: { equals: nick, mode: "insensitive" } },
    include: { link: true }
  });
}

export async function moderationRoutes(app: FastifyInstance) {
  app.get("/moderation/punishments", { preHandler: requirePermission("discord.moderation") }, async (req) => {
    const query = req.query as { nick?: string; type?: string; take?: string; skip?: string; active?: string };
    const take = parseTake(query.take, 50, 200);
    const skip = parseSkip(query.skip);
    const type = query.type && Object.values<string>(["BAN", "TEMPBAN", "KICK", "MUTE", "UNMUTE", "UNBAN", "WARN", "TIMEOUT"]).includes(query.type)
      ? (query.type as PunishmentType)
      : undefined;
    const punishments = await prisma.punishment.findMany({
      where: {
        targetNick: query.nick ? { contains: query.nick, mode: "insensitive" } : undefined,
        type,
        active: query.active === "true" ? true : query.active === "false" ? false : undefined
      },
      orderBy: { createdAt: "desc" },
      take,
      skip,
      include: { player: { select: { id: true, nick: true, uuid: true } } }
    });
    return { punishments };
  });

  app.get("/moderation/warnings/:nick", { preHandler: requirePermission("discord.moderation") }, async (req, reply) => {
    const nick = (req.params as { nick: string }).nick;
    const player = await findPlayerByNick(nick);
    if (!player) return reply.code(404).send({ error: "Gracz nie istnieje" });
    const warnings = await prisma.warning.findMany({
      where: { playerId: player.id },
      orderBy: { createdAt: "desc" }
    });
    return { player: { id: player.id, nick: player.nick, uuid: player.uuid }, warnings };
  });

  app.post("/moderation/warn", { preHandler: requirePermission("discord.moderation") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const nick = asString(body.nick).trim();
    const reason = asString(body.reason).trim();
    if (!nick || nick.length > 32) fail(400, "Nieprawidłowy nick");
    if (!reason) fail(400, "Podaj powód ostrzeżenia");
    const player = await findPlayerByNick(nick);
    const source = auditSource(user);
    let warning = null;
    if (player) {
      warning = await prisma.warning.create({
        data: { playerId: player.id, reason, staffName: user.discordName, source }
      });
    }
    const punishment = await prisma.punishment.create({
      data: {
        playerId: player?.id,
        targetNick: player?.nick || nick,
        targetUuid: player?.uuid,
        type: "WARN",
        reason,
        active: false,
        staffId: staffActorId(user),
        staffName: user.discordName,
        source
      }
    });
    let minecraft: { ok: boolean; error?: string } | undefined;
    if (player) {
      try {
        await bridge.run("warn", { uuid: player.uuid, nick: player.nick, reason });
        minecraft = { ok: true };
      } catch (error) {
        minecraft = { ok: false, error: error instanceof Error ? error.message : "Most Minecraft nie odpowiada" };
      }
    }
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "MOD_WARN",
      target: nick,
      reason,
      source
    });
    return { ok: true, punishment, warning, minecraft };
  });

  app.post("/moderation/kick", { preHandler: requirePermission("discord.moderation") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const nick = asString(body.nick).trim();
    const reason = asString(body.reason, "Brak powodu").trim() || "Brak powodu";
    if (!nick) fail(400, "Nieprawidłowy nick");
    const player = await findPlayerByNick(nick);
    const source = auditSource(user);
    const punishment = await prisma.punishment.create({
      data: {
        playerId: player?.id,
        targetNick: player?.nick || nick,
        targetUuid: player?.uuid,
        type: "KICK",
        reason,
        active: false,
        staffId: staffActorId(user),
        staffName: user.discordName,
        source
      }
    });
    let minecraft: { ok: boolean; error?: string } | undefined;
    if (player) {
      try {
        await bridge.run("kick", { uuid: player.uuid, nick: player.nick, reason });
        minecraft = { ok: true };
      } catch (error) {
        minecraft = { ok: false, error: error instanceof Error ? error.message : "Most Minecraft nie odpowiada" };
      }
    }
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "MOD_KICK",
      target: nick,
      reason,
      source
    });
    return { ok: true, punishment, minecraft };
  });

  app.post("/moderation/timeout", { preHandler: requirePermission("discord.moderation") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const nick = asString(body.nick).trim();
    const reason = asString(body.reason, "Brak powodu").trim() || "Brak powodu";
    const durationMs = Number(body.durationMs ?? (body.durationMinutes !== undefined ? Number(body.durationMinutes) * 60_000 : NaN));
    if (!nick) fail(400, "Nieprawidłowy nick");
    if (!Number.isFinite(durationMs) || durationMs < 1000) fail(400, "Podaj czas timeoutu (durationMs)");
    const player = await findPlayerByNick(nick);
    const source = auditSource(user);
    const expiresAt = new Date(Date.now() + durationMs);
    const punishment = await prisma.punishment.create({
      data: {
        playerId: player?.id,
        targetNick: player?.nick || nick,
        targetUuid: player?.uuid,
        type: "TIMEOUT",
        reason,
        durationMs: BigInt(Math.floor(durationMs)),
        expiresAt,
        active: true,
        staffId: staffActorId(user),
        staffName: user.discordName,
        source
      }
    });
    let minecraft: { ok: boolean; error?: string } | undefined;
    if (player) {
      try {
        await bridge.run("mute", { uuid: player.uuid, nick: player.nick, reason, durationMs });
        await prisma.minecraftPlayer.update({ where: { id: player.id }, data: { mutedUntil: expiresAt } });
        minecraft = { ok: true };
      } catch (error) {
        minecraft = { ok: false, error: error instanceof Error ? error.message : "Most Minecraft nie odpowiada" };
      }
    }
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "MOD_TIMEOUT",
      target: nick,
      reason,
      source,
      metadata: { durationMs }
    });
    return { ok: true, punishment, minecraft };
  });

  app.get("/settings/automod", async (req) => {
    requireStaff(req);
    const row = await prisma.setting.findUnique({ where: { key: "automod" } });
    const discordRow = await prisma.setting.findUnique({ where: { key: "discord" } });
    const stored = row?.value && typeof row.value === "object" ? (row.value as Record<string, unknown>) : {};
    const discord = discordRow?.value && typeof discordRow.value === "object" ? (discordRow.value as Record<string, unknown>) : {};
    const roleCatalog = stored.roleCatalog || discord.roleCatalog || [];
    return { automod: { ...AUTOMOD_DEFAULTS, ...stored, roleCatalog } };
  });

  app.put("/settings/automod", { preHandler: requirePermission("automod.manage") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const current = await prisma.setting.findUnique({ where: { key: "automod" } });
    const stored = current?.value && typeof current.value === "object" ? (current.value as Record<string, unknown>) : {};
    const next = { ...AUTOMOD_DEFAULTS, ...stored, ...body };
    const row = await prisma.setting.upsert({
      where: { key: "automod" },
      update: { value: next },
      create: { key: "automod", value: next }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "AUTOMOD_UPDATE",
      source: auditSource(user)
    });
    return { automod: row.value };
  });
}

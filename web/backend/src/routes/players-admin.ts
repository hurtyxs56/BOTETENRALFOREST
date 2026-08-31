import type { FastifyInstance } from "fastify";
import type { PunishmentType } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { audit } from "../lib/audit.js";
import { bridge } from "../minecraft/bridge.js";
import { requirePermission } from "../middleware/auth.js";
import { asRecord, asString, auditSource, fail, staffActorId } from "../lib/http.js";

async function findPlayer(id: string) {
  const byId = await prisma.minecraftPlayer.findUnique({ where: { id } });
  if (byId) return byId;
  const byUuid = await prisma.minecraftPlayer.findUnique({ where: { uuid: id } });
  if (byUuid) return byUuid;
  return prisma.minecraftPlayer.findFirst({
    where: { nick: { equals: id, mode: "insensitive" } }
  });
}

async function requirePlayer(id: string) {
  const player = await findPlayer(id);
  if (!player) fail(404, "Gracz nie istnieje");
  return player;
}

function durationFrom(body: Record<string, unknown>): { durationMs?: bigint; expiresAt?: Date } {
  const raw = body.durationMs ?? (body.durationMinutes !== undefined ? Number(body.durationMinutes) * 60_000 : undefined);
  if (raw === undefined || raw === null || raw === "") return {};
  const ms = Number(raw);
  if (!Number.isFinite(ms) || ms < 0) fail(400, "Nieprawidłowy czas trwania");
  if (ms === 0) return {};
  return { durationMs: BigInt(Math.floor(ms)), expiresAt: new Date(Date.now() + ms) };
}

export async function playersAdminRoutes(app: FastifyInstance) {
  app.post("/players/:id/kick", { preHandler: requirePermission("minecraft.kick") }, async (req) => {
    const user = req.authUser!;
    const player = await requirePlayer((req.params as { id: string }).id);
    const body = asRecord(req.body);
    const reason = asString(body.reason, "Brak powodu").trim() || "Brak powodu";
    try {
      await bridge.run("kick", { uuid: player.uuid, nick: player.nick, reason });
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Most Minecraft nie odpowiada");
    }
    const source = auditSource(user);
    const punishment = await prisma.punishment.create({
      data: {
        playerId: player.id,
        targetNick: player.nick,
        targetUuid: player.uuid,
        type: "KICK",
        reason,
        active: false,
        staffId: staffActorId(user),
        staffName: user.discordName,
        source
      }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "PLAYER_KICK",
      target: player.nick,
      reason,
      source
    });
    return { ok: true, punishment };
  });

  app.post("/players/:id/ban", { preHandler: requirePermission("minecraft.ban") }, async (req) => {
    const user = req.authUser!;
    const player = await requirePlayer((req.params as { id: string }).id);
    const body = asRecord(req.body);
    const reason = asString(body.reason, "Brak powodu").trim() || "Brak powodu";
    const { durationMs, expiresAt } = durationFrom(body);
    const type: PunishmentType = durationMs ? "TEMPBAN" : "BAN";
    try {
      await bridge.run("ban", {
        uuid: player.uuid,
        nick: player.nick,
        reason,
        durationMs: durationMs !== undefined ? Number(durationMs) : null
      });
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Most Minecraft nie odpowiada");
    }
    const source = auditSource(user);
    const punishment = await prisma.punishment.create({
      data: {
        playerId: player.id,
        targetNick: player.nick,
        targetUuid: player.uuid,
        type,
        reason,
        durationMs,
        expiresAt,
        active: true,
        staffId: staffActorId(user),
        staffName: user.discordName,
        source
      }
    });
    await prisma.minecraftPlayer.update({ where: { id: player.id }, data: { banned: true } });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "PLAYER_BAN",
      target: player.nick,
      reason,
      source,
      metadata: { type, durationMs: durationMs?.toString() ?? null }
    });
    return { ok: true, punishment };
  });

  app.post("/players/:id/unban", { preHandler: requirePermission("minecraft.ban") }, async (req) => {
    const user = req.authUser!;
    const player = await requirePlayer((req.params as { id: string }).id);
    const body = asRecord(req.body);
    const reason = asString(body.reason, "Odblokowanie").trim() || "Odblokowanie";
    try {
      await bridge.run("unban", { uuid: player.uuid, nick: player.nick, reason });
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Most Minecraft nie odpowiada");
    }
    const source = auditSource(user);
    await prisma.punishment.updateMany({
      where: { playerId: player.id, type: { in: ["BAN", "TEMPBAN"] }, active: true },
      data: { active: false }
    });
    const punishment = await prisma.punishment.create({
      data: {
        playerId: player.id,
        targetNick: player.nick,
        targetUuid: player.uuid,
        type: "UNBAN",
        reason,
        active: false,
        staffId: staffActorId(user),
        staffName: user.discordName,
        source
      }
    });
    await prisma.minecraftPlayer.update({ where: { id: player.id }, data: { banned: false } });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "PLAYER_UNBAN",
      target: player.nick,
      reason,
      source
    });
    return { ok: true, punishment };
  });

  app.post("/players/:id/mute", { preHandler: requirePermission("minecraft.mute") }, async (req) => {
    const user = req.authUser!;
    const player = await requirePlayer((req.params as { id: string }).id);
    const body = asRecord(req.body);
    const reason = asString(body.reason, "Brak powodu").trim() || "Brak powodu";
    const { durationMs, expiresAt } = durationFrom(body);
    try {
      await bridge.run("mute", {
        uuid: player.uuid,
        nick: player.nick,
        reason,
        durationMs: durationMs !== undefined ? Number(durationMs) : null
      });
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Most Minecraft nie odpowiada");
    }
    const source = auditSource(user);
    const punishment = await prisma.punishment.create({
      data: {
        playerId: player.id,
        targetNick: player.nick,
        targetUuid: player.uuid,
        type: "MUTE",
        reason,
        durationMs,
        expiresAt,
        active: true,
        staffId: staffActorId(user),
        staffName: user.discordName,
        source
      }
    });
    await prisma.minecraftPlayer.update({
      where: { id: player.id },
      data: { mutedUntil: expiresAt ?? new Date("9999-12-31T00:00:00.000Z") }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "PLAYER_MUTE",
      target: player.nick,
      reason,
      source,
      metadata: { durationMs: durationMs?.toString() ?? null }
    });
    return { ok: true, punishment };
  });

  app.post("/players/:id/unmute", { preHandler: requirePermission("minecraft.mute") }, async (req) => {
    const user = req.authUser!;
    const player = await requirePlayer((req.params as { id: string }).id);
    const body = asRecord(req.body);
    const reason = asString(body.reason, "Odciszenie").trim() || "Odciszenie";
    try {
      await bridge.run("unmute", { uuid: player.uuid, nick: player.nick, reason });
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Most Minecraft nie odpowiada");
    }
    const source = auditSource(user);
    await prisma.punishment.updateMany({
      where: { playerId: player.id, type: "MUTE", active: true },
      data: { active: false }
    });
    const punishment = await prisma.punishment.create({
      data: {
        playerId: player.id,
        targetNick: player.nick,
        targetUuid: player.uuid,
        type: "UNMUTE",
        reason,
        active: false,
        staffId: staffActorId(user),
        staffName: user.discordName,
        source
      }
    });
    await prisma.minecraftPlayer.update({ where: { id: player.id }, data: { mutedUntil: null } });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "PLAYER_UNMUTE",
      target: player.nick,
      reason,
      source
    });
    return { ok: true, punishment };
  });

  app.post("/players/:id/teleport", { preHandler: requirePermission("minecraft.teleport") }, async (req) => {
    const user = req.authUser!;
    const player = await requirePlayer((req.params as { id: string }).id);
    const body = asRecord(req.body);
    const target = asString(body.target || body.to).trim();
    const world = asString(body.world).trim() || undefined;
    const x = body.x !== undefined ? Number(body.x) : undefined;
    const y = body.y !== undefined ? Number(body.y) : undefined;
    const z = body.z !== undefined ? Number(body.z) : undefined;
    if (!target && (x === undefined || y === undefined || z === undefined)) {
      fail(400, "Podaj współrzędne x, y, z albo nick gracza docelowego");
    }
    if ([x, y, z].some((n) => n !== undefined && !Number.isFinite(n))) {
      fail(400, "Nieprawidłowe współrzędne teleportacji");
    }
    try {
      await bridge.run("teleport", {
        uuid: player.uuid,
        nick: player.nick,
        target: target || null,
        x: x ?? null,
        y: y ?? null,
        z: z ?? null,
        world: world ?? null
      });
    } catch (error) {
      fail(503, error instanceof Error ? error.message : "Most Minecraft nie odpowiada");
    }
    const source = auditSource(user);
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "PLAYER_TELEPORT",
      target: player.nick,
      source,
      metadata: { target: target || null, x: x ?? null, y: y ?? null, z: z ?? null, world: world ?? null }
    });
    return { ok: true };
  });
}

import { EventEmitter } from "node:events";
import type { FastifyInstance } from "fastify";
import { AuditSource, Prisma, WebRole } from "@prisma/client";
import { ROLE_RANK, SECRET_KEYS, redactSecrets, type WebRole as Role } from "@eternal-forest/shared";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";
import { audit } from "../lib/audit.js";
import { requirePermission } from "../middleware/auth.js";
import { asRecord, asString, auditSource, fail, parseSkip, parseTake, staffActorId } from "../lib/http.js";

export const musicBus = new EventEmitter();
const MUSIC_KEY = "music:state";

type MusicState = {
  playing: boolean;
  paused: boolean;
  track: string | null;
  volume: number;
  updatedAt: number;
};

const DEFAULT_MUSIC: MusicState = {
  playing: false,
  paused: false,
  track: null,
  volume: 80,
  updatedAt: 0
};

function isForbiddenSettingKey(key: string) {
  const upper = key.toUpperCase();
  return SECRET_KEYS.some(
    (s) =>
      upper === s ||
      upper.includes(s) ||
      upper.includes("TOKEN") ||
      upper.includes("PASSWORD") ||
      upper.includes("SECRET") ||
      upper.includes("API_KEY")
  );
}

async function getMusicState(): Promise<MusicState> {
  const raw = await redis.get(MUSIC_KEY);
  if (!raw) return { ...DEFAULT_MUSIC };
  try {
    return { ...DEFAULT_MUSIC, ...(JSON.parse(raw) as Partial<MusicState>) };
  } catch {
    return { ...DEFAULT_MUSIC };
  }
}

async function setMusicState(patch: Partial<MusicState>) {
  const current = await getMusicState();
  const next: MusicState = { ...current, ...patch, updatedAt: Date.now() };
  if (next.volume < 0) next.volume = 0;
  if (next.volume > 100) next.volume = 100;
  await redis.set(MUSIC_KEY, JSON.stringify(next));
  musicBus.emit("state", next);
  musicBus.emit("change", next);
  return next;
}

function rangeStart(range: string) {
  const now = Date.now();
  const ms = range === "day" ? 86_400_000 : range === "week" ? 7 * 86_400_000 : 30 * 86_400_000;
  return new Date(now - ms);
}

const ROLES = new Set<string>(Object.values(WebRole));

export async function adminMiscRoutes(app: FastifyInstance) {
  app.get("/logs", { preHandler: requirePermission("logs.view") }, async (req) => {
    const query = req.query as { source?: string; action?: string; q?: string; take?: string; skip?: string };
    const take = parseTake(query.take, 50, 200);
    const skip = parseSkip(query.skip);
    const q = query.q?.trim();
    const source = query.source && Object.values(AuditSource).includes(query.source as AuditSource)
      ? (query.source as AuditSource)
      : undefined;
    const logs = await prisma.auditLog.findMany({
      where: {
        source,
        action: query.action ? { contains: query.action, mode: "insensitive" } : undefined,
        OR: q
          ? [
              { actorName: { contains: q, mode: "insensitive" } },
              { action: { contains: q, mode: "insensitive" } },
              { target: { contains: q, mode: "insensitive" } },
              { reason: { contains: q, mode: "insensitive" } }
            ]
          : undefined
      },
      orderBy: { createdAt: "desc" },
      take,
      skip
    });
    return {
      logs: logs.map((row) => ({
        ...row,
        metadata: row.metadata ? redactSecrets(row.metadata) : null
      }))
    };
  });

  app.get("/settings/:key", { preHandler: requirePermission("settings.manage") }, async (req) => {
    const key = (req.params as { key: string }).key;
    if (isForbiddenSettingKey(key)) fail(403, "Ten klucz konfiguracji nie jest dostępny przez API");
    const row = await prisma.setting.findUnique({ where: { key } });
    return { key, value: row ? redactSecrets(row.value) : null };
  });

  app.put("/settings/:key", { preHandler: requirePermission("settings.manage") }, async (req) => {
    const user = req.authUser!;
    const key = (req.params as { key: string }).key;
    if (isForbiddenSettingKey(key)) fail(403, "Nie można zapisać sekretu przez panel ustawień");
    const body = asRecord(req.body);
    const value = body.value !== undefined ? body.value : body;
    const row = await prisma.setting.upsert({
      where: { key },
      update: { value: value as Prisma.InputJsonValue },
      create: { key, value: value as Prisma.InputJsonValue }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "SETTING_UPDATE",
      target: key,
      source: auditSource(user)
    });
    return { key, value: redactSecrets(row.value) };
  });

  app.put("/settings", { preHandler: requirePermission("settings.manage") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const entries = Array.isArray(body.items)
      ? (body.items as Array<{ key?: string; value?: unknown }>)
      : Object.entries(body.settings && typeof body.settings === "object" ? (body.settings as Record<string, unknown>) : body).map(
          ([key, value]) => ({ key, value })
        );
    const updated: Array<{ key: string; value: unknown }> = [];
    for (const item of entries) {
      const key = asString(item.key).trim();
      if (!key) continue;
      if (isForbiddenSettingKey(key)) fail(403, `Odrzucono zapis sekretu: ${key}`);
      const row = await prisma.setting.upsert({
        where: { key },
        update: { value: item.value as Prisma.InputJsonValue },
        create: { key, value: item.value as Prisma.InputJsonValue }
      });
      updated.push({ key, value: redactSecrets(row.value) });
    }
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "SETTING_BULK_UPDATE",
      source: auditSource(user),
      metadata: { keys: updated.map((u) => u.key) }
    });
    return { settings: updated };
  });

  app.put("/ranks/mappings", { preHandler: requirePermission("roles.manage") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const list = (Array.isArray(body.mappings) ? body.mappings : Array.isArray(body.ranks) ? body.ranks : body) as unknown[];
    if (!Array.isArray(list)) fail(400, "Podaj listę mapowań rang");
    const mappings = list.map((raw) => {
      const row = asRecord(raw);
      const mcRank = asString(row.mcRank).trim();
      const discordRole = asString(row.discordRole).trim();
      if (!mcRank || !discordRole) fail(400, "Każde mapowanie wymaga mcRank i discordRole");
      return {
        mcRank,
        discordRole,
        color: asString(row.color, "#7d9b84") || "#7d9b84",
        priority: Number(row.priority || 0) || 0
      };
    });
    await prisma.$transaction([
      prisma.rankMapping.deleteMany(),
      ...mappings.map((m) => prisma.rankMapping.create({ data: m }))
    ]);
    const ranks = await prisma.rankMapping.findMany({ orderBy: { priority: "desc" } });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "RANK_MAPPINGS_UPDATE",
      source: auditSource(user)
    });
    return { ranks };
  });

  app.get("/users", { preHandler: requirePermission("users.manage") }, async (req) => {
    const query = req.query as { q?: string; role?: string; take?: string; skip?: string };
    const take = parseTake(query.take, 50, 200);
    const skip = parseSkip(query.skip);
    const role = query.role && ROLES.has(query.role) ? (query.role as WebRole) : undefined;
    const users = await prisma.user.findMany({
      where: {
        role,
        OR: query.q
          ? [
              { discordName: { contains: query.q, mode: "insensitive" } },
              { discordId: { contains: query.q, mode: "insensitive" } }
            ]
          : undefined
      },
      orderBy: { createdAt: "desc" },
      take,
      skip,
      include: { link: true }
    });
    return { users };
  });

  app.patch("/users", { preHandler: requirePermission("users.manage") }, async (req) => {
    const actor = req.authUser!;
    const body = asRecord(req.body);
    const id = asString(body.id).trim();
    if (!id) fail(400, "Podaj identyfikator użytkownika");
    return updateUserAccess(actor.id, actor.role, actor.discordName, id, body);
  });

  app.patch("/users/:id/role", { preHandler: requirePermission("users.manage") }, async (req) => {
    const actor = req.authUser!;
    const body = asRecord(req.body);
    return updateUserAccess(actor.id, actor.role, actor.discordName, (req.params as { id: string }).id, {
      role: body.role
    });
  });

  app.patch("/users/:id/permissions", { preHandler: requirePermission("users.manage") }, async (req) => {
    const actor = req.authUser!;
    const body = asRecord(req.body);
    const extraPerms = body.extraPerms;
    if (!Array.isArray(extraPerms) || extraPerms.some((p) => typeof p !== "string")) {
      fail(400, "extraPerms musi być listą uprawnień");
    }
    return updateUserAccess(actor.id, actor.role, actor.discordName, (req.params as { id: string }).id, {
      extraPerms: extraPerms as string[]
    });
  });

  app.get("/analytics", { preHandler: requirePermission("analytics.view") }, async (req) => {
    const range = String((req.query as { range?: string }).range || "week");
    if (!["day", "week", "month"].includes(range)) fail(400, "Zakres musi być day, week albo month");
    const from = rangeStart(range);
    const [
      statsAgg,
      lastStat,
      joins,
      leaves,
      tickets,
      ticketsByStatus,
      orders,
      orderByStatus,
      players,
      newPlayers,
      onlinePlayers
    ] = await Promise.all([
      prisma.serverStat.aggregate({
        where: { recordedAt: { gte: from } },
        _avg: { tps: true, playerCount: true, mspt: true, cpu: true, pingMs: true, ramUsedMb: true },
        _max: { playerCount: true, tps: true },
        _min: { tps: true },
        _count: true
      }),
      prisma.serverStat.findFirst({ orderBy: { recordedAt: "desc" } }),
      prisma.playerJoinLeave.count({ where: { createdAt: { gte: from }, type: "join" } }),
      prisma.playerJoinLeave.count({ where: { createdAt: { gte: from }, type: "quit" } }),
      prisma.ticket.count({ where: { createdAt: { gte: from } } }),
      prisma.ticket.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.order.aggregate({
        where: { createdAt: { gte: from } },
        _count: true,
        _sum: { amount: true }
      }),
      prisma.order.groupBy({
        by: ["status"],
        where: { createdAt: { gte: from } },
        _count: { _all: true },
        _sum: { amount: true }
      }),
      prisma.minecraftPlayer.count(),
      prisma.minecraftPlayer.count({
        where: { OR: [{ firstJoin: { gte: from } }, { createdAt: { gte: from }, firstJoin: null }] }
      }),
      prisma.minecraftPlayer.count({ where: { online: true } })
    ]);
    return {
      range,
      from,
      server: {
        samples: statsAgg._count,
        avgTps: statsAgg._avg.tps,
        minTps: statsAgg._min.tps,
        maxTps: statsAgg._max.tps,
        avgPlayers: statsAgg._avg.playerCount,
        peakPlayers: statsAgg._max.playerCount,
        avgMspt: statsAgg._avg.mspt,
        avgCpu: statsAgg._avg.cpu,
        avgPingMs: statsAgg._avg.pingMs,
        avgRamUsedMb: statsAgg._avg.ramUsedMb,
        latest: lastStat
      },
      activity: { joins, leaves },
      tickets: {
        created: tickets,
        byStatus: Object.fromEntries(ticketsByStatus.map((r) => [r.status, r._count._all]))
      },
      shop: {
        orders: orders._count,
        revenue: orders._sum.amount,
        byStatus: Object.fromEntries(
          orderByStatus.map((r) => [r.status, { count: r._count._all, amount: r._sum.amount }])
        )
      },
      players: { total: players, online: onlinePlayers, newInRange: newPlayers }
    };
  });

  app.get("/music", { preHandler: requirePermission("music.control") }, async () => {
    return { music: await getMusicState() };
  });

  app.post("/music/play", { preHandler: requirePermission("music.control") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const track = asString(body.track || body.query || body.url).trim();
    if (!track) fail(400, "Podaj utwór, zapytanie albo URL");
    const music = await setMusicState({ playing: true, paused: false, track });
    musicBus.emit("play", music, { actor: user.discordName });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "MUSIC_PLAY",
      target: track,
      source: auditSource(user)
    });
    return { music };
  });

  app.post("/music/pause", { preHandler: requirePermission("music.control") }, async (req) => {
    const user = req.authUser!;
    const current = await getMusicState();
    const music = await setMusicState({ playing: false, paused: true, track: current.track });
    musicBus.emit("pause", music, { actor: user.discordName });
    return { music };
  });

  app.post("/music/skip", { preHandler: requirePermission("music.control") }, async (req) => {
    const user = req.authUser!;
    const music = await setMusicState({ playing: false, paused: false, track: null });
    musicBus.emit("skip", music, { actor: user.discordName });
    return { music };
  });

  app.post("/music/stop", { preHandler: requirePermission("music.control") }, async (req) => {
    const user = req.authUser!;
    const music = await setMusicState({ playing: false, paused: false, track: null });
    musicBus.emit("stop", music, { actor: user.discordName });
    return { music };
  });

  app.post("/music/volume", { preHandler: requirePermission("music.control") }, async (req) => {
    const user = req.authUser!;
    const volume = Number(asRecord(req.body).volume);
    if (!Number.isFinite(volume)) fail(400, "Podaj głośność 0–100");
    const music = await setMusicState({ volume });
    musicBus.emit("volume", music, { actor: user.discordName });
    return { music };
  });
}

async function updateUserAccess(
  actorId: string,
  actorRole: WebRole,
  actorName: string,
  targetId: string,
  patch: Record<string, unknown>
) {
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) fail(404, "Użytkownik nie istnieje");
  if (actorRole !== "OWNER") {
    if (ROLE_RANK[target.role as Role] >= ROLE_RANK[actorRole as Role]) {
      fail(403, "Nie możesz edytować użytkownika o równym lub wyższym stanowisku");
    }
  }
  let role = target.role;
  if (patch.role !== undefined) {
    const next = asString(patch.role);
    if (!ROLES.has(next)) fail(400, "Nieprawidłowa rola");
    if (next === "OWNER" && actorRole !== "OWNER") fail(403, "Tylko właściciel może nadać rolę OWNER");
    if (actorRole !== "OWNER" && ROLE_RANK[next as Role] >= ROLE_RANK[actorRole as Role]) {
      fail(403, "Nie możesz nadać roli równej lub wyższej od własnej");
    }
    if (target.role === "OWNER" && next !== "OWNER") {
      const owners = await prisma.user.count({ where: { role: "OWNER" } });
      if (owners <= 1) fail(400, "Nie można usunąć ostatniego właściciela");
    }
    role = next as WebRole;
  }
  let extraPerms = target.extraPerms;
  if (Array.isArray(patch.extraPerms)) {
    extraPerms = (patch.extraPerms as unknown[]).filter((p): p is string => typeof p === "string");
  }
  const user = await prisma.user.update({
    where: { id: target.id },
    data: { role, extraPerms },
    include: { link: true }
  });
  await audit({
    actorId: actorId === "service" ? undefined : actorId,
    actorName,
    action: "USER_ACCESS_UPDATE",
    target: user.id,
    source: actorId === "service" ? "API" : "WEB",
    metadata: { role, extraPerms }
  });
  return { user };
}

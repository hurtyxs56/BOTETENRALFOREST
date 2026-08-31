import type { FastifyInstance } from "fastify";
import { hasPermission, type WebRole as Role } from "@eternal-forest/shared";
import { prisma } from "../lib/prisma.js";
import { audit } from "../lib/audit.js";
import { bridge } from "../minecraft/bridge.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { asRecord, asString, auditSource, fail, parseSkip, parseTake, staffActorId } from "../lib/http.js";
import { finalizeGiveaway } from "../jobs/giveaways.js";

function parseDate(value: unknown, field: string) {
  const raw = asString(value) || (value instanceof Date ? value.toISOString() : "");
  const date = new Date(raw || String(value ?? ""));
  if (!raw && (typeof value === "number" || value instanceof Date)) {
    const fromNum = new Date(value as number | Date);
    if (!Number.isNaN(fromNum.getTime())) return fromNum;
  }
  if (Number.isNaN(date.getTime())) fail(400, `Nieprawidłowa data: ${field}`);
  return date;
}

export async function communityRoutes(app: FastifyInstance) {
  app.post("/events", { preHandler: requirePermission("events.manage") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const title = asString(body.title).trim().slice(0, 160);
    const description = asString(body.description).trim();
    const reward = asString(body.reward).trim();
    if (!title || !description || !reward) fail(400, "Podaj tytuł, opis i nagrodę wydarzenia");
    const event = await prisma.event.create({
      data: {
        title,
        description,
        reward,
        location: asString(body.location).trim() || null,
        startsAt: parseDate(body.startsAt, "startsAt"),
        published: body.published !== false,
        createdBy: user.id === "service" ? user.discordName : user.id
      }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "EVENT_CREATE",
      target: event.id,
      source: auditSource(user)
    });
    return { event };
  });

  app.patch("/events/:id", { preHandler: requirePermission("events.manage") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const existing = await prisma.event.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!existing) fail(404, "Wydarzenie nie istnieje");
    const event = await prisma.event.update({
      where: { id: existing.id },
      data: {
        title: body.title !== undefined ? asString(body.title).trim().slice(0, 160) : undefined,
        description: body.description !== undefined ? asString(body.description).trim() : undefined,
        reward: body.reward !== undefined ? asString(body.reward).trim() : undefined,
        location: body.location !== undefined ? asString(body.location).trim() || null : undefined,
        startsAt: body.startsAt !== undefined ? parseDate(body.startsAt, "startsAt") : undefined,
        published: typeof body.published === "boolean" ? body.published : undefined
      }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "EVENT_UPDATE",
      target: event.id,
      source: auditSource(user)
    });
    return { event };
  });

  app.delete("/events/:id", { preHandler: requirePermission("events.manage") }, async (req) => {
    const user = req.authUser!;
    const id = (req.params as { id: string }).id;
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) fail(404, "Wydarzenie nie istnieje");
    await prisma.event.delete({ where: { id } });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "EVENT_DELETE",
      target: id,
      source: auditSource(user)
    });
    return { ok: true };
  });

  app.get("/giveaways", async (req) => {
    const user = req.authUser;
    const staff = Boolean(user && hasPermission(user.role as Role, user.extraPerms, "giveaways.manage"));
    const giveaways = await prisma.giveaway.findMany({
      where: staff ? undefined : { status: { in: ["ACTIVE", "SCHEDULED"] } },
      orderBy: { endsAt: "asc" },
      include: { _count: { select: { entries: true } } }
    });
    return { giveaways };
  });

  app.post("/giveaways", { preHandler: requirePermission("giveaways.manage") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const prize = asString(body.prize).trim();
    const winnersCount = Math.max(1, Math.min(50, Number(body.winnersCount || 1)));
    if (!prize) fail(400, "Podaj nagrodę konkursu");
    const endsAt = parseDate(body.endsAt, "endsAt");
    if (endsAt.getTime() <= Date.now()) fail(400, "Data zakończenia musi być w przyszłości");
    const giveaway = await prisma.giveaway.create({
      data: {
        prize,
        winnersCount,
        endsAt,
        channelId: asString(body.channelId).trim() || null,
        messageId: asString(body.messageId).trim() || null,
        createdBy: user.id === "service" ? user.discordName : user.id,
        status: "ACTIVE"
      }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "GIVEAWAY_CREATE",
      target: giveaway.id,
      source: auditSource(user)
    });
    return { giveaway };
  });

  app.post("/giveaways/:id/enter", async (req) => {
    const user = requireAuth(req);
    if (user.service) fail(400, "Konto systemowe nie może brać udziału w konkursie");
    const giveaway = await prisma.giveaway.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!giveaway) fail(404, "Konkurs nie istnieje");
    if (giveaway.status !== "ACTIVE" || giveaway.endsAt <= new Date()) fail(400, "Konkurs nie przyjmuje już zgłoszeń");
    try {
      const entry = await prisma.giveawayEntry.create({
        data: { giveawayId: giveaway.id, userId: user.id }
      });
      return { ok: true, entry };
    } catch {
      fail(409, "Już bierzesz udział w tym konkursie");
    }
  });

  app.post("/giveaways/:id/end", { preHandler: requirePermission("giveaways.manage") }, async (req) => {
    const user = req.authUser!;
    try {
      const giveaway = await finalizeGiveaway((req.params as { id: string }).id, user.discordName);
      return { giveaway };
    } catch (error) {
      const status = (error as Error & { statusCode?: number }).statusCode || 500;
      fail(status, error instanceof Error ? error.message : "Nie udało się zakończyć konkursu");
    }
  });

  app.post("/news", { preHandler: requirePermission("news.manage") }, async (req) => {
    const user = req.authUser!;
    if (user.service) fail(400, "Wiadomości może dodać tylko konto użytkownika");
    const body = asRecord(req.body);
    const title = asString(body.title).trim().slice(0, 200);
    const content = asString(body.content).trim();
    if (!title || !content) fail(400, "Podaj tytuł i treść newsa");
    const item = await prisma.news.create({
      data: {
        title,
        content,
        imageUrl: asString(body.imageUrl).trim() || null,
        authorId: user.id,
        published: body.published !== false
      }
    });
    await audit({
      actorId: user.id,
      actorName: user.discordName,
      action: "NEWS_CREATE",
      target: item.id,
      source: auditSource(user)
    });
    return { news: item };
  });

  app.patch("/news/:id", { preHandler: requirePermission("news.manage") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const existing = await prisma.news.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!existing) fail(404, "News nie istnieje");
    const item = await prisma.news.update({
      where: { id: existing.id },
      data: {
        title: body.title !== undefined ? asString(body.title).trim().slice(0, 200) : undefined,
        content: body.content !== undefined ? asString(body.content).trim() : undefined,
        imageUrl: body.imageUrl !== undefined ? asString(body.imageUrl).trim() || null : undefined,
        published: typeof body.published === "boolean" ? body.published : undefined
      }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "NEWS_UPDATE",
      target: item.id,
      source: auditSource(user)
    });
    return { news: item };
  });

  app.delete("/news/:id", { preHandler: requirePermission("news.manage") }, async (req) => {
    const user = req.authUser!;
    const id = (req.params as { id: string }).id;
    const existing = await prisma.news.findUnique({ where: { id } });
    if (!existing) fail(404, "News nie istnieje");
    await prisma.news.delete({ where: { id } });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "NEWS_DELETE",
      target: id,
      source: auditSource(user)
    });
    return { ok: true };
  });

  app.post("/news/:id/publish", { preHandler: requirePermission("news.manage") }, async (req) => {
    const user = req.authUser!;
    const existing = await prisma.news.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!existing) fail(404, "News nie istnieje");
    const item = await prisma.news.update({
      where: { id: existing.id },
      data: { published: true }
    });
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "NEWS_PUBLISH",
      target: item.id,
      source: auditSource(user)
    });
    return { news: item };
  });

  app.post("/announcements", { preHandler: requirePermission("announcements.publish") }, async (req) => {
    const user = req.authUser!;
    const body = asRecord(req.body);
    const title = asString(body.title).trim().slice(0, 160);
    const content = asString(body.content).trim();
    if (!title || !content) fail(400, "Podaj tytuł i treść ogłoszenia");
    const announcement = await prisma.announcement.create({
      data: {
        title,
        content,
        ctaLabel: asString(body.ctaLabel).trim() || null,
        ctaUrl: asString(body.ctaUrl).trim() || null,
        publishWeb: body.publishWeb !== false,
        publishDiscord: body.publishDiscord === true,
        publishMinecraft: body.publishMinecraft === true,
        createdBy: user.id === "service" ? user.discordName : user.id
      }
    });
    if (announcement.publishMinecraft) {
      try {
        bridge.send("broadcast", { message: `${title}: ${content}`, nick: user.discordName });
      } catch {
        /* serwer może być offline — ogłoszenie i tak zapisane */
      }
    }
    await audit({
      actorId: staffActorId(user),
      actorName: user.discordName,
      action: "ANNOUNCEMENT_CREATE",
      target: announcement.id,
      source: auditSource(user)
    });
    return { announcement };
  });

  app.get("/notifications", async (req) => {
    const user = requireAuth(req);
    const take = parseTake((req.query as { take?: string }).take, 50, 200);
    const skip = parseSkip((req.query as { skip?: string }).skip);
    const unread = (req.query as { unread?: string }).unread === "true";
    const notifications = await prisma.notification.findMany({
      where: {
        OR: [{ userId: user.id }, { userId: null }],
        read: unread ? false : undefined
      },
      orderBy: { createdAt: "desc" },
      take,
      skip
    });
    return { notifications };
  });

  app.patch("/notifications/:id/read", async (req) => {
    const user = requireAuth(req);
    const row = await prisma.notification.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!row) fail(404, "Powiadomienie nie istnieje");
    if (row.userId && row.userId !== user.id) fail(403, "To powiadomienie nie należy do Ciebie");
    if (!row.userId) {
      return { notification: row, read: true };
    }
    const notification = await prisma.notification.update({
      where: { id: row.id },
      data: { read: true }
    });
    return { notification };
  });

  app.post("/notifications/read-all", async (req) => {
    const user = requireAuth(req);
    const result = await prisma.notification.updateMany({
      where: { userId: user.id, read: false },
      data: { read: true }
    });
    return { ok: true, updated: result.count };
  });

  app.get("/rewards", async () => {
    const rewards = await prisma.reward.findMany({
      where: { active: true },
      orderBy: { name: "asc" }
    });
    return { rewards };
  });

  app.post("/rewards/claim", async (req) => {
    const user = requireAuth(req);
    if (user.service) fail(400, "Konto systemowe nie może odbierać nagród");
    const rewardId = asString(asRecord(req.body).rewardId).trim();
    if (!rewardId) fail(400, "Podaj identyfikator nagrody");
    const reward = await prisma.reward.findUnique({ where: { id: rewardId } });
    if (!reward || !reward.active) fail(404, "Nagroda nie istnieje albo jest nieaktywna");
    const existing = await prisma.rewardClaim.findUnique({
      where: { rewardId_userId: { rewardId: reward.id, userId: user.id } }
    });
    if (existing) fail(409, "Ta nagroda została już odebrana");
    const link = await prisma.accountLink.findUnique({ where: { userId: user.id } });
    const needLink = /link|minecraft|nick/i.test(reward.requirement || "") || Boolean(reward.mcCommand.trim());
    if (needLink && !link) fail(400, "Najpierw połącz konto Minecraft");
    if (reward.mcCommand.trim()) {
      if (!link) fail(400, "Najpierw połącz konto Minecraft");
      try {
        const command = reward.mcCommand.replaceAll("{player}", link.minecraftNick);
        await bridge.dispatchCommand(command);
      } catch (error) {
        fail(503, error instanceof Error ? error.message : "Nie udało się wydać nagrody na serwerze");
      }
    }
    const claim = await prisma.rewardClaim.create({
      data: { rewardId: reward.id, userId: user.id }
    });
    await audit({
      actorId: user.id,
      actorName: user.discordName,
      action: "REWARD_CLAIM",
      target: reward.id,
      source: auditSource(user)
    });
    return { ok: true, claim, reward };
  });
}

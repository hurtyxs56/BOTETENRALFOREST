import type { FastifyInstance } from "fastify";
import { AUTOMOD_DEFAULTS } from "@eternal-forest/shared";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";
import { bridge } from "../minecraft/bridge.js";
import { config } from "../config.js";
import { requireAuth } from "../middleware/auth.js";
import { nanoid } from "nanoid";
import { BOT_COMMANDS } from "../lib/bot-catalog.js";

export async function publicRoutes(app: FastifyInstance) {
  app.get("/status", async () => {
    const live = bridge.getStatus();
    return {
      ...live,
      name: config.serverName,
      version: live.version || config.minecraftVersion,
      discordInvite: config.discord.invite
    };
  });

  app.get("/server", async () => {
    const live = bridge.getStatus();
    const totals = await prisma.minecraftPlayer.aggregate({
      _count: true,
      _sum: { playtimeMs: true, kills: true }
    });
    return {
      ...live,
      name: config.serverName,
      totals: {
        players: totals._count,
        playtimeMs: totals._sum.playtimeMs?.toString() || "0",
        kills: totals._sum.kills || 0
      }
    };
  });

  app.get("/players/online", async () => {
    const live = bridge.getStatus();
    if (live.online && live.players.length) return { players: live.players };
    const players = await prisma.minecraftPlayer.findMany({
      where: { online: true },
      orderBy: { nick: "asc" }
    });
    return { players };
  });

  app.get("/players", async (req) => {
    const q = (req.query as { q?: string; take?: string }).q;
    const take = Math.min(100, Number((req.query as { take?: string }).take || 50));
    const players = await prisma.minecraftPlayer.findMany({
      where: q
        ? { OR: [{ nick: { contains: q, mode: "insensitive" } }, { uuid: { contains: q, mode: "insensitive" } }] }
        : undefined,
      orderBy: { lastJoin: "desc" },
      take,
      include: { link: true }
    });
    return { players };
  });

  app.get("/players/nick/:nick", async (req, reply) => {
    const nick = (req.params as { nick: string }).nick;
    const player = await prisma.minecraftPlayer.findFirst({
      where: { nick: { equals: nick, mode: "insensitive" } },
      include: { link: true, warnings: true, punishments: { take: 20, orderBy: { createdAt: "desc" } } }
    });
    if (!player) return reply.code(404).send({ error: "Gracz nie istnieje" });
    return { player };
  });

  app.get("/leaderboard", async (req) => {
    const category = String((req.query as { category?: string }).category || "playtime");
    const order =
      category === "kills"
        ? { kills: "desc" as const }
        : category === "economy"
          ? { balance: "desc" as const }
          : category === "achievements"
            ? { achievements: "desc" as const }
            : category === "activity"
              ? { lastJoin: "desc" as const }
              : { playtimeMs: "desc" as const };
    const players = await prisma.minecraftPlayer.findMany({ orderBy: order, take: 50 });
    return { category, players };
  });

  app.get("/news", async () => {
    const items = await prisma.news.findMany({
      where: { published: true },
      orderBy: { createdAt: "desc" },
      include: { author: { select: { discordName: true } } }
    });
    return { news: items };
  });

  app.get("/events", async () => {
    const events = await prisma.event.findMany({
      where: { published: true },
      orderBy: { startsAt: "asc" }
    });
    return { events };
  });

  app.get("/shop/products", async () => {
    const products = await prisma.product.findMany({ where: { active: true }, orderBy: { category: "asc" } });
    return { products };
  });

  app.get("/ranks", async () => {
    const mappings = await prisma.rankMapping.findMany({ orderBy: { priority: "desc" } });
    return { ranks: mappings };
  });

  app.get("/announcements", async () => {
    const items = await prisma.announcement.findMany({
      where: { publishWeb: true },
      orderBy: { createdAt: "desc" },
      take: 20
    });
    return { announcements: items };
  });

  app.get("/bot/commands", async () => {
    const groups = [...new Set(BOT_COMMANDS.map((c) => c.group))];
    return { commands: BOT_COMMANDS, groups };
  });

  app.get("/bot/features", async () => {
    const automodRow = await prisma.setting.findUnique({ where: { key: "automod" } });
    const stored = automodRow?.value && typeof automodRow.value === "object" ? (automodRow.value as Record<string, unknown>) : {};
    const automod = { ...AUTOMOD_DEFAULTS, ...stored };
    const automodPublic = { ...automod, badWordsList: undefined };
    delete (automodPublic as { badWordsList?: unknown }).badWordsList;

    const [ticketsOpen, giveawaysActive, eventsUpcoming] = await Promise.all([
      prisma.ticket.count({ where: { status: "OPEN" } }),
      prisma.giveaway.count({ where: { status: "ACTIVE" } }),
      prisma.event.count({ where: { published: true, startsAt: { gte: new Date() } } })
    ]);

    let music = { playing: false, paused: false, track: null as string | null, volume: 80 };
    try {
      const raw = await redis.get("music:state");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<typeof music>;
        music = { ...music, ...parsed };
      }
    } catch {
      /* redis opcjonalny dla katalogu */
    }

    const live = bridge.getStatus();
    const automodOn = Object.entries(automodPublic)
      .filter(([, v]) => v === true)
      .map(([k]) => k);

    return {
      automod: automodPublic,
      automodOn,
      bridgeOnline: live.online,
      playerCount: live.playerCount,
      ticketsOpen,
      giveawaysActive,
      eventsUpcoming,
      music: {
        playing: Boolean(music.playing),
        paused: Boolean(music.paused),
        track: music.track,
        volume: music.volume
      }
    };
  });
}

export async function linkRoutes(app: FastifyInstance) {
  app.post("/link/request", async (req, reply) => {
    const user = requireAuth(req);
    const body = req.body as { nick?: string };
    const nick = (body.nick || "").trim();
    if (!nick || nick.length > 16) return reply.code(400).send({ error: "Nieprawidłowy nick" });
    const code = nanoid(5).toUpperCase();
    await prisma.linkCode.create({
      data: {
        code,
        discordId: user.discordId,
        nick,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000)
      }
    });
    return { code, expiresInMinutes: 15, instruction: `Wpisz na serwerze: /link ${code}` };
  });

  app.post("/link/unlink", async (req) => {
    const user = requireAuth(req);
    await prisma.accountLink.deleteMany({ where: { userId: user.id } });
    return { ok: true };
  });

  app.get("/link/status", async (req) => {
    const user = requireAuth(req);
    const link = await prisma.accountLink.findUnique({ where: { userId: user.id }, include: { player: true } });
    return { link };
  });
}

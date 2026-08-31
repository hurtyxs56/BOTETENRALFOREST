import { prisma } from "../lib/prisma.js";
import { audit } from "../lib/audit.js";

function pickWinners(userIds: string[], count: number) {
  const pool = [...new Set(userIds)];
  const winners: string[] = [];
  const n = Math.min(Math.max(1, count), pool.length);
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    winners.push(pool.splice(idx, 1)[0]!);
  }
  return winners;
}

export async function finalizeGiveaway(id: string, actorName = "SYSTEM") {
  return prisma.$transaction(async (tx) => {
    const giveaway = await tx.giveaway.findUnique({
      where: { id },
      include: { entries: true }
    });
    if (!giveaway) throw Object.assign(new Error("Konkurs nie istnieje"), { statusCode: 404 });
    if (giveaway.status !== "ACTIVE" && giveaway.status !== "SCHEDULED") {
      throw Object.assign(new Error("Konkurs nie jest aktywny"), { statusCode: 400 });
    }
    const winners = pickWinners(
      giveaway.entries.map((e) => e.userId),
      giveaway.winnersCount
    );
    const updated = await tx.giveaway.update({
      where: { id },
      data: { status: "ENDED", winners },
      include: { entries: true }
    });
    if (winners.length) {
      await tx.notification.createMany({
        data: winners.map((userId) => ({
          userId,
          type: "giveaway_win",
          title: "Wygrana w konkursie",
          body: `Wygrałeś: ${giveaway.prize}`
        }))
      });
    }
    await audit({
      actorName,
      action: "GIVEAWAY_END",
      target: id,
      source: actorName === "SYSTEM" ? "SYSTEM" : "WEB",
      metadata: { winners, prize: giveaway.prize }
    });
    return updated;
  });
}

export async function endExpiredGiveaways() {
  const due = await prisma.giveaway.findMany({
    where: { status: "ACTIVE", endsAt: { lt: new Date() } },
    select: { id: true }
  });
  const closed = [];
  for (const row of due) {
    try {
      closed.push(await finalizeGiveaway(row.id, "SYSTEM"));
    } catch (error) {
      console.error("[giveaways]", error instanceof Error ? error.message : "błąd");
    }
  }
  return closed;
}

export function startGiveawayJob() {
  const tick = () => {
    void endExpiredGiveaways();
  };
  tick();
  return setInterval(tick, 30_000);
}

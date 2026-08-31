import { prisma } from "../lib/prisma.js";
import { bridge } from "../minecraft/bridge.js";

export async function writeServerSnapshot() {
  if (!bridge.isConnected()) return null;
  const status = bridge.getStatus();
  if (!status.online) return null;
  return prisma.serverStat.create({
    data: {
      online: status.online,
      playerCount: status.playerCount,
      maxPlayers: status.maxPlayers,
      tps: status.tps,
      mspt: status.mspt,
      ramUsedMb: status.ramUsedMb,
      ramMaxMb: status.ramMaxMb,
      cpu: status.cpu,
      pingMs: status.pingMs
    }
  });
}

export function startSnapshotJob() {
  const tick = async () => {
    try {
      await writeServerSnapshot();
    } catch (error) {
      console.error("[snapshots]", error instanceof Error ? error.message : "błąd");
    }
  };
  void tick();
  return setInterval(() => {
    void tick();
  }, 60_000);
}

import { EventEmitter } from "node:events";
import type { WebSocket } from "ws";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";
import { config } from "../config.js";
import { audit } from "../lib/audit.js";

export type ServerSnapshot = {
  online: boolean;
  playerCount: number;
  maxPlayers: number;
  tps: number;
  mspt: number;
  ramUsedMb: number;
  ramMaxMb: number;
  cpu: number;
  pingMs: number;
  version: string;
  players: Array<{ uuid: string; nick: string; rank: string }>;
  lastSeen: number;
};

type BridgeMessage = { type: string; id?: string; payload?: Record<string, unknown> };

const OFFLINE: ServerSnapshot = {
  online: false,
  playerCount: 0,
  maxPlayers: 100,
  tps: 0,
  mspt: 0,
  ramUsedMb: 0,
  ramMaxMb: 0,
  cpu: 0,
  pingMs: 0,
  version: config.minecraftVersion,
  players: [],
  lastSeen: 0
};

class MinecraftBridge extends EventEmitter {
  private socket: WebSocket | null = null;
  private snapshot: ServerSnapshot = { ...OFFLINE };
  private pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }>();

  getStatus(): ServerSnapshot {
    if (Date.now() - this.snapshot.lastSeen > 15_000) {
      return { ...this.snapshot, online: false, playerCount: 0, players: [] };
    }
    return this.snapshot;
  }

  isConnected() {
    return this.socket !== null && this.getStatus().online;
  }

  attach(socket: WebSocket) {
    this.socket = socket;
    socket.on("message", (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as BridgeMessage;
        void this.handle(msg);
      } catch {
        /* ignore malformed */
      }
    });
    socket.on("close", () => {
      if (this.socket === socket) {
        this.socket = null;
        this.snapshot = { ...this.snapshot, online: false, playerCount: 0, players: [], lastSeen: Date.now() };
        this.emit("status", this.snapshot);
        void prisma.notification.create({
          data: { type: "server_offline", title: "Serwer offline", body: "Most Minecraft rozłączył się." }
        });
      }
    });
  }

  private async handle(msg: BridgeMessage) {
    const p = msg.payload || {};
    switch (msg.type) {
      case "hello":
        this.snapshot.online = true;
        this.snapshot.lastSeen = Date.now();
        this.emit("status", this.snapshot);
        await prisma.notification.create({
          data: { type: "server_online", title: "Serwer online", body: `${config.serverName} jest dostępny.` }
        });
        break;
      case "status": {
        const players = Array.isArray(p.players) ? (p.players as ServerSnapshot["players"]) : this.snapshot.players;
        this.snapshot = {
          online: true,
          playerCount: Number(p.playerCount ?? players.length),
          maxPlayers: Number(p.maxPlayers ?? 100),
          tps: Number(p.tps ?? 20),
          mspt: Number(p.mspt ?? 0),
          ramUsedMb: Number(p.ramUsedMb ?? 0),
          ramMaxMb: Number(p.ramMaxMb ?? 0),
          cpu: Number(p.cpu ?? 0),
          pingMs: Number(p.pingMs ?? 0),
          version: String(p.version ?? config.minecraftVersion),
          players,
          lastSeen: Date.now()
        };
        await redis.set("mc:status", JSON.stringify(this.snapshot), "EX", 30);
        this.emit("status", this.snapshot);
        break;
      }
      case "chat":
        await this.persistChat(p);
        this.emit("chat", p);
        break;
      case "console":
        await prisma.consoleLog.create({ data: { line: String(p.line || "").slice(0, 2000) } });
        this.emit("console", String(p.line || ""));
        break;
      case "playerJoin":
        await this.upsertPlayer(p, true);
        await prisma.playerJoinLeave.create({
          data: { uuid: String(p.uuid), nick: String(p.nick), type: "join" }
        });
        this.emit("join", p);
        break;
      case "playerQuit":
        await this.upsertPlayer(p, false);
        await prisma.playerJoinLeave.create({
          data: { uuid: String(p.uuid), nick: String(p.nick), type: "quit" }
        });
        this.emit("quit", p);
        break;
      case "statsSync":
        if (Array.isArray(p.players)) {
          for (const player of p.players as Record<string, unknown>[]) {
            await this.upsertPlayer(player, Boolean(player.online));
          }
        }
        break;
      case "link":
        this.emit("link", p);
        break;
      case "commandResult": {
        const id = String(msg.id || p.id || "");
        const pending = this.pending.get(id);
        if (pending) {
          clearTimeout(pending.timer);
          this.pending.delete(id);
          if (p.ok === false) pending.reject(new Error(String(p.output || "Komenda nie powiodła się")));
          else pending.resolve(p);
        }
        break;
      }
      default:
        break;
    }
  }

  private async persistChat(p: Record<string, unknown>) {
    const nick = String(p.nick || "Unknown");
    const uuid = p.uuid ? String(p.uuid) : null;
    let playerId: string | undefined;
    if (uuid) {
      const player = await prisma.minecraftPlayer.findUnique({ where: { uuid } });
      playerId = player?.id;
    }
    const row = await prisma.chatMessage.create({
      data: {
        playerId,
        nick,
        rank: String(p.rank || "GRACZ"),
        content: String(p.content || "").slice(0, 500),
        source: "MINECRAFT"
      }
    });
    this.emit("chat:saved", row);
  }

  private async upsertPlayer(p: Record<string, unknown>, online: boolean) {
    const uuid = String(p.uuid || "");
    const nick = String(p.nick || "Unknown");
    if (!uuid) return;
    await prisma.minecraftPlayer.upsert({
      where: { uuid },
      update: {
        nick,
        rank: String(p.rank || "GRACZ"),
        online,
        lastJoin: online ? new Date() : undefined,
        lastQuit: online ? undefined : new Date(),
        playtimeMs: p.playtimeMs !== undefined ? BigInt(String(p.playtimeMs)) : undefined,
        kills: p.kills !== undefined ? Number(p.kills) : undefined,
        deaths: p.deaths !== undefined ? Number(p.deaths) : undefined,
        balance: p.balance !== undefined ? Number(p.balance) : undefined,
        achievements: p.achievements !== undefined ? Number(p.achievements) : undefined,
        firstJoin: p.firstJoin ? new Date(String(p.firstJoin)) : undefined
      },
      create: {
        uuid,
        nick,
        rank: String(p.rank || "GRACZ"),
        online,
        firstJoin: p.firstJoin ? new Date(String(p.firstJoin)) : new Date(),
        lastJoin: new Date(),
        playtimeMs: p.playtimeMs !== undefined ? BigInt(String(p.playtimeMs)) : 0n,
        kills: Number(p.kills || 0),
        deaths: Number(p.deaths || 0),
        balance: Number(p.balance || 0),
        achievements: Number(p.achievements || 0)
      }
    });
  }

  send(type: string, payload: Record<string, unknown> = {}, id?: string) {
    if (!this.socket) throw new Error("Serwer Minecraft jest offline");
    this.socket.send(JSON.stringify({ type, id, payload }));
  }

  run(type: string, payload: Record<string, unknown> = {}, timeoutMs = 8000) {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error("Timeout mostu Minecraft"));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.send(type, payload, id);
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(error as Error);
      }
    });
  }

  async dispatchCommand(command: string) {
    const cleaned = sanitizeMinecraftCommand(command);
    return this.run("command", { command: cleaned });
  }
}

const FORBIDDEN = /[;&|`$<>\\]|runtime\.exec|processbuilder|\bcmd\b|\bbash\b|\bsh\b|\bpowershell\b/i;

export function sanitizeMinecraftCommand(raw: string) {
  const command = raw.trim().replace(/^\//, "");
  if (!command) throw new Error("Pusta komenda");
  if (FORBIDDEN.test(command)) throw new Error("Komenda odrzucona przez filtr bezpieczeństwa");
  if (command.length > 500) throw new Error("Komenda zbyt długa");
  return command;
}

export const bridge = new MinecraftBridge();

import type { Server as HttpServer } from "node:http";
import type { FastifyInstance } from "fastify";
import { Server } from "socket.io";
import { getSessionUserId, sessionCookieName } from "../lib/session.js";
import { prisma } from "../lib/prisma.js";
import { bridge } from "../minecraft/bridge.js";
import { config } from "../config.js";
import { musicBus } from "../routes/admin-misc.js";

type SocketUser = {
  id: string;
  discordName: string;
  role: string;
};

function parseCookieHeader(header?: string) {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

export function attachSocket(httpServer: HttpServer, _app: FastifyInstance) {
  const io = new Server(httpServer, {
    cors: {
      origin: config.publicWebUrl,
      credentials: true
    },
    path: "/socket.io"
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const userId = await getSessionUserId(cookies[sessionCookieName()]);
      if (userId) {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (user) {
          socket.data.user = {
            id: user.id,
            discordName: user.discordName,
            role: user.role
          } satisfies SocketUser;
        }
      }
      next();
    } catch {
      next();
    }
  });

  io.on("connection", (socket) => {
    socket.join("public");
    const user = socket.data.user as SocketUser | undefined;
    if (user) {
      socket.join(`user:${user.id}`);
      if (user.role !== "USER") socket.join("staff");
    }
    socket.emit("status", bridge.getStatus());
  });

  bridge.on("chat", (payload) => {
    io.to("public").emit("chat", payload);
  });
  bridge.on("status", (payload) => {
    io.to("public").emit("status", payload);
  });
  bridge.on("console", (line) => {
    io.to("staff").emit("console", { line });
  });
  bridge.on("join", (payload) => {
    io.to("public").emit("join", payload);
  });
  bridge.on("quit", (payload) => {
    io.to("public").emit("quit", payload);
  });

  musicBus.on("state", (state) => {
    io.to("staff").emit("music", state);
  });

  return io;
}

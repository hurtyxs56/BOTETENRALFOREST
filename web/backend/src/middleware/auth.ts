import type { FastifyInstance, FastifyRequest } from "fastify";
import { WebRole } from "@prisma/client";
import { hasPermission, type Permission, type WebRole as Role } from "@eternal-forest/shared";
import { prisma } from "../lib/prisma.js";
import { getSessionUserId, sessionCookieName } from "../lib/session.js";
import { config } from "../config.js";

export type AuthUser = {
  id: string;
  discordId: string;
  discordName: string;
  discordAvatar: string | null;
  role: WebRole;
  extraPerms: string[];
  service?: "bot" | "plugin" | "web";
};

declare module "fastify" {
  interface FastifyRequest {
    authUser: AuthUser | null;
  }
}

function isServiceKey(header?: string) {
  if (!header) return false;
  const token = header.startsWith("Bearer ") ? header.slice(7) : header;
  return token === config.apiKey && Boolean(config.apiKey);
}

export async function resolveUser(req: FastifyRequest): Promise<AuthUser | null> {
  const auth = req.headers.authorization;
  const apiKeyHeader = req.headers["x-api-key"];
  if (isServiceKey(auth) || (typeof apiKeyHeader === "string" && apiKeyHeader === config.apiKey)) {
    return {
      id: "service",
      discordId: "0",
      discordName: "SYSTEM",
      discordAvatar: null,
      role: "OWNER",
      extraPerms: ["*"],
      service: "bot"
    };
  }
  const sessionId = req.cookies?.[sessionCookieName()];
  const userId = await getSessionUserId(sessionId);
  if (!userId) return null;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  return {
    id: user.id,
    discordId: user.discordId,
    discordName: user.discordName,
    discordAvatar: user.discordAvatar,
    role: user.role,
    extraPerms: user.extraPerms,
    service: "web"
  };
}

export async function authPlugin(app: FastifyInstance) {
  app.decorateRequest("authUser", null);
  app.addHook("preHandler", async (req) => {
    req.authUser = await resolveUser(req);
  });
}

export function requireAuth(req: FastifyRequest) {
  if (!req.authUser) {
    const err = new Error("Wymagane logowanie") as Error & { statusCode?: number };
    err.statusCode = 401;
    throw err;
  }
  return req.authUser;
}

export function requirePermission(permission: Permission) {
  return async (req: FastifyRequest) => {
    const user = requireAuth(req);
    if (!hasPermission(user.role as Role, user.extraPerms, permission)) {
      const err = new Error("Brak uprawnienia: " + permission) as Error & { statusCode?: number };
      err.statusCode = 403;
      throw err;
    }
  };
}

export function requireStaff(req: FastifyRequest) {
  const user = requireAuth(req);
  if (user.role === "USER") {
    const err = new Error("Brak dostępu do panelu administracyjnego") as Error & { statusCode?: number };
    err.statusCode = 403;
    throw err;
  }
  return user;
}

export function csrfGuard(req: FastifyRequest) {
  if (req.authUser?.service) return;
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return;
  const origin = req.headers.origin;
  if (origin && origin !== config.publicWebUrl) {
    const err = new Error("Nieprawidłowe origin (CSRF)") as Error & { statusCode?: number };
    err.statusCode = 403;
    throw err;
  }
  const cookieToken = req.cookies?.ef_csrf;
  const headerToken = req.headers["x-csrf-token"];
  if (!cookieToken || cookieToken !== headerToken) {
    const err = new Error("Brak tokenu CSRF") as Error & { statusCode?: number };
    err.statusCode = 403;
    throw err;
  }
}

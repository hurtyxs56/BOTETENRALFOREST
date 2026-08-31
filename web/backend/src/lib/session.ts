import { randomBytes } from "node:crypto";
import { prisma } from "./prisma.js";
import { redis } from "./redis.js";

const COOKIE = "ef_session";
const TTL_SECONDS = 60 * 60 * 24 * 14;

export function sessionCookieName() {
  return COOKIE;
}

export async function createSession(userId: string) {
  const id = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + TTL_SECONDS * 1000);
  await prisma.session.create({ data: { id, userId, expiresAt } });
  await redis.set(`session:${id}`, userId, "EX", TTL_SECONDS);
  return { id, expiresAt };
}

export async function getSessionUserId(sessionId?: string | null) {
  if (!sessionId) return null;
  const cached = await redis.get(`session:${sessionId}`);
  if (cached) return cached;
  const row = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!row || row.expiresAt < new Date()) {
    if (row) await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
    return null;
  }
  const ttl = Math.max(1, Math.floor((row.expiresAt.getTime() - Date.now()) / 1000));
  await redis.set(`session:${sessionId}`, row.userId, "EX", ttl);
  return row.userId;
}

export async function destroySession(sessionId?: string | null) {
  if (!sessionId) return;
  await redis.del(`session:${sessionId}`);
  await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
}

export function cookieOptions(expiresAt: Date) {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt
  };
}

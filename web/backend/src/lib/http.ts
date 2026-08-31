import { timingSafeEqual } from "node:crypto";
import type { AuditSource } from "@prisma/client";
import type { AuthUser } from "../middleware/auth.js";

export function fail(statusCode: number, message: string): never {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  throw err;
}

export function auditSource(user: AuthUser): AuditSource {
  if (user.service === "bot") return "DISCORD";
  if (user.service) return "API";
  return "WEB";
}

export function staffActorId(user: AuthUser): string | undefined {
  return user.service ? undefined : user.id;
}

export function parseTake(raw: unknown, fallback: number, max: number) {
  const n = Number(raw ?? fallback);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(max, Math.floor(n));
}

export function parseSkip(raw: unknown) {
  const n = Number(raw ?? 0);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

export function asRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

export function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

export function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

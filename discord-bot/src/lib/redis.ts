import { Redis } from "ioredis";
import { config } from "../config.js";

const memory = new Map<string, { value: string; exp: number }>();
let warnedOffline = false;

function memGet(key: string) {
  const row = memory.get(key);
  if (!row) return null;
  if (row.exp && row.exp < Date.now()) {
    memory.delete(key);
    return null;
  }
  return row.value;
}

function warnOffline(err?: Error) {
  if (warnedOffline) return;
  warnedOffline = true;
  const extra = err?.message ? ` (${err.message})` : "";
  console.warn(`[redis] brak serwera — cache w pamięci procesu${extra}`);
}

function makeClient() {
  return new Redis(config.redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    enableReadyCheck: false,
    retryStrategy: () => null,
    reconnectOnError: () => false
  });
}

export let redis: Redis | null = makeClient();

redis?.on("error", (err: Error) => {
  warnOffline(err);
  if (redis) {
    try {
      redis.disconnect(false);
    } catch {
      /* ignore */
    }
    redis = null;
  }
});

function live() {
  return redis && (redis.status === "ready" || redis.status === "connect");
}

export async function cacheGet(key: string): Promise<string | null> {
  try {
    if (live()) return await redis!.get(key);
  } catch {
    /* fallback */
  }
  return memGet(key);
}

export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  memory.set(key, { value, exp: Date.now() + ttlSeconds * 1000 });
  try {
    if (live()) await redis!.set(key, value, "EX", ttlSeconds);
  } catch {
    /* memory only */
  }
}

export async function cacheDel(key: string): Promise<void> {
  memory.delete(key);
  try {
    if (live()) await redis!.del(key);
  } catch {
    /* ignore */
  }
}

export async function connectRedis() {
  if (!redis) return;
  try {
    await redis.connect();
    console.log("[redis] połączono");
  } catch (error) {
    warnOffline(error instanceof Error ? error : undefined);
    try {
      redis.disconnect(false);
    } catch {
      /* ignore */
    }
    redis = null;
  }
}

export function disconnectRedis() {
  if (!redis) return;
  try {
    redis.disconnect(false);
  } catch {
    /* already closed */
  }
  redis = null;
}
